<script lang="ts" setup>
import type { BasicKind, BasicNode, BasicScope } from '#/mdm/types';

import { computed, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';

import {
  Button,
  FormItem,
  Input,
  message,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  TreeSelect,
} from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';

type TreeRow = BasicNode & { children?: TreeRow[] };

const route = useRoute();
const store = useMdmStore();
const locked = true;
const formStatusOptions = computed(() => store.enumOptions('recordStatus'));
const statusOptions = computed(() => [
  { label: '全部状态', value: 'all' },
  ...formStatusOptions.value,
]);
const sourceOptions = computed(() => [
  { label: '全部来源', value: 'all' },
  ...store.enumOptions('nodeSource'),
]);
const keyword = ref('');
const tagKeyword = ref('');
const status = ref<'active' | 'all' | 'disabled'>('active');
const source = ref<'all' | 'manual' | 'sync'>('all');
const level = ref<'all' | number>('all');
const open = ref(false);
const isNew = ref(true);
const form = reactive({
  code: '',
  name: '',
  parentCode: '',
  source: 'manual' as BasicNode['source'],
  status: 'active' as BasicNode['status'],
  tag: '',
});

const scope = computed<BasicScope>(() =>
  route.path.includes('/material/') ? 'material' : 'product',
);
const kind = computed<BasicKind>(() =>
  route.path.endsWith('/type') ? 'type' : 'category',
);
const title = computed(() => (kind.value === 'type' ? '类型管理' : '类目管理'));
const modalTitle = computed(() => {
  if (isNew.value) {
    return '添加上层';
  }
  if (form.source === 'sync') {
    return '挂到上层';
  }
  return '编辑';
});
const pool = computed(() =>
  store.db.basicNodes.filter(
    (item) => item.scope === scope.value && item.kind === kind.value,
  ),
);

const levelOptions = computed(() => {
  let max = 1;
  for (const item of pool.value) {
    max = Math.max(max, item.level);
  }
  const options: Array<{ label: string; value: 'all' | number }> = [
    { label: '全部分类等级', value: 'all' },
  ];
  for (let index = 1; index <= max; index += 1) {
    options.push({ label: levelText(index), value: index });
  }
  return options;
});

const tree = computed(() => {
  const byParent = new Map<string, BasicNode[]>();
  for (const item of pool.value) {
    const list = byParent.get(item.parentCode) ?? [];
    list.push(item);
    byParent.set(item.parentCode, list);
  }
  const nameQuery = keyword.value.trim();
  const tagQuery = tagKeyword.value.trim();
  const selfMatch = (item: BasicNode) => {
    if (level.value !== 'all' && item.level !== level.value) {
      return false;
    }
    if (source.value !== 'all' && item.source !== source.value) {
      return false;
    }
    if (status.value !== 'all' && item.status !== status.value) {
      return false;
    }
    if (nameQuery && !item.name.includes(nameQuery)) {
      return false;
    }
    if (tagQuery && !item.tag.includes(tagQuery)) {
      return false;
    }
    return true;
  };
  const matched = new Set<string>();
  const walk = (item: BasicNode): boolean => {
    let childHit = false;
    for (const child of byParent.get(item.code) ?? []) {
      if (walk(child)) {
        childHit = true;
      }
    }
    const hit = selfMatch(item) || (level.value === 'all' && childHit);
    if (hit) {
      matched.add(item.code);
    }
    return hit;
  };
  for (const item of byParent.get('') ?? []) {
    walk(item);
  }
  const build = (parentCode: string): TreeRow[] =>
    (byParent.get(parentCode) ?? []).flatMap((item) => {
      const children = build(item.code);
      if (!matched.has(item.code)) {
        return children;
      }
      return [
        {
          ...item,
          children: children.length > 0 ? children : undefined,
        },
      ];
    });
  return build('');
});

const parentTree = computed(() => {
  const manual = pool.value.filter(
    (item) => item.source === 'manual' && item.code !== form.code,
  );
  const blocked = new Set<string>();
  if (form.code) {
    const walk = (code: string) => {
      blocked.add(code);
      for (const item of pool.value) {
        if (item.parentCode === code) {
          walk(item.code);
        }
      }
    };
    walk(form.code);
  }
  const byParent = new Map<string, BasicNode[]>();
  for (const item of manual) {
    if (blocked.has(item.code)) {
      continue;
    }
    const list = byParent.get(item.parentCode) ?? [];
    list.push(item);
    byParent.set(item.parentCode, list);
  }
  const build = (parentCode: string): Array<Record<string, unknown>> =>
    (byParent.get(parentCode) ?? []).map((item) => ({
      children: build(item.code),
      title: `${levelText(item.level)} ${item.name}`,
      value: item.code,
    }));
  return build('');
});

const queryColumns = [
  { key: 'name', label: '名称' },
  { key: 'tag', label: '标签' },
  { key: 'code', label: '编码' },
];

function levelText(value: number) {
  return ['', '一级', '二级', '三级', '四级', '五级'][value] ?? `第${value}级`;
}

function reset() {
  keyword.value = '';
  tagKeyword.value = '';
  status.value = 'active';
  source.value = 'all';
  level.value = 'all';
}

function openCreate(parentCode = '') {
  isNew.value = true;
  form.code = '';
  form.name = '';
  form.parentCode = parentCode;
  form.source = 'manual';
  form.status = 'active';
  form.tag = '';
  open.value = true;
}

function openEdit(record: BasicNode) {
  isNew.value = false;
  form.code = record.code;
  form.name = record.name;
  form.parentCode = record.parentCode;
  form.source = record.source;
  form.status = record.status;
  form.tag = record.tag;
  open.value = true;
}

function save() {
  const result = store.saveBasicNode({
    code: form.code,
    isNew: isNew.value,
    kind: kind.value,
    name: form.name,
    parentCode: form.parentCode || '',
    scope: scope.value,
    status: form.status,
    tag: form.tag,
  });
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  open.value = false;
  message.success(result.message);
}

function remove(code: string) {
  const result = store.removeBasicNode(code);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}
</script>

<template>
  <MdmPage :title="title">
    <Space class="mb-3" wrap>
      <Input
        v-model:value="keyword"
        allow-clear
        placeholder="名称"
        style="width: 160px"
      />
      <Select
        v-model:value="level"
        :options="levelOptions"
        style="width: 150px"
      />
      <Select
        v-model:value="status"
        :options="statusOptions"
        style="width: 130px"
      />
      <Input
        v-model:value="tagKeyword"
        allow-clear
        placeholder="标签"
        style="width: 140px"
      />
      <Select
        v-model:value="source"
        :options="sourceOptions"
        style="width: 140px"
      />
      <Button @click="reset"> 重置 </Button>
      <Button v-if="!locked" type="primary" @click="openCreate()">
        添加上层
      </Button>
    </Space>
    <MdmQuery :columns="queryColumns" :rows="tree">
      <template #default="{ rows: shown }">
        <Table :data-source="shown" :pagination="false" row-key="code">
          <Table.Column data-index="name" title="名称" />
          <Table.Column title="分类等级" width="110">
            <template #default="{ record }">
              {{ levelText(record.level) }}
            </template>
          </Table.Column>
          <Table.Column data-index="tag" title="标签" width="140">
            <template #default="{ record }">
              {{ record.tag || '—' }}
            </template>
          </Table.Column>
          <Table.Column title="来源" width="110">
            <template #default="{ record }">
              <Tag :color="record.source === 'sync' ? 'gold' : 'blue'">
                {{ record.source === 'sync' ? '同步底层' : '自行维护' }}
              </Tag>
            </template>
          </Table.Column>
          <Table.Column title="状态" width="100">
            <template #default="{ record }">
              {{
                store.enumLabel('recordStatus', record.status, record.status)
              }}
            </template>
          </Table.Column>
          <Table.Column v-if="!locked" title="操作" width="220">
            <template #default="{ record }">
              <Button
                v-if="record.source === 'manual'"
                type="link"
                @click="openCreate(record.code)"
              >
                新增子级
              </Button>
              <Button type="link" @click="openEdit(record)">
                {{ record.source === 'sync' ? '挂上层' : '编辑' }}
              </Button>
              <Popconfirm
                v-if="record.source === 'manual'"
                title="删除该上层？"
                @confirm="remove(record.code)"
              >
                <Button danger type="link"> 删除 </Button>
              </Popconfirm>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>
    <Modal v-model:open="open" :title="modalTitle" @ok="save">
      <FormItem label="名称" required>
        <Input v-model:value="form.name" :disabled="form.source === 'sync'" />
      </FormItem>
      <FormItem label="上级">
        <TreeSelect
          v-model:value="form.parentCode"
          allow-clear
          :dropdown-style="{ maxHeight: '360px', overflow: 'auto' }"
          placeholder="不选则为一级"
          show-search
          style="width: 100%"
          tree-default-expand-all
          :tree-data="parentTree"
          tree-node-filter-prop="title"
        />
      </FormItem>
      <FormItem label="标签">
        <Input v-model:value="form.tag" />
      </FormItem>
      <FormItem label="状态">
        <Select
          v-model:value="form.status"
          :options="formStatusOptions"
          style="width: 100%"
        />
      </FormItem>
    </Modal>
  </MdmPage>
</template>
