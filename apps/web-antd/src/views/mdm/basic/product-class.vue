<script lang="ts" setup>
import type { ProductClass } from '#/mdm/types';

import { computed, reactive, ref } from 'vue';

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
} from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';

type ClassRow = ProductClass & { children?: ClassRow[] };

const store = useMdmStore();
const locked = true;
const keyword = ref('');
const tagKeyword = ref('');
const status = ref<'active' | 'all' | 'disabled'>('active');
const source = ref<'all' | 'non_rd' | 'rd'>('all');
const level = ref<'all' | number>('all');
const open = ref(false);
const isNew = ref(true);
const readOnly = ref(false);
const form = reactive({
  code: '',
  level: 1,
  name: '',
  parentCode: '',
  status: 'active' as ProductClass['status'],
  tag: '',
});

const formStatusOptions = computed(() => store.enumOptions('recordStatus'));
const statusOptions = computed(() => [
  { label: '全部状态', value: 'all' },
  ...formStatusOptions.value,
]);
const sourceOptions = computed(() => [
  { label: '全部来源', value: 'all' },
  ...store.enumOptions('classSource'),
]);

const tree = computed(() => {
  const all = store.db.productClasses ?? [];
  const byParent = new Map<string, ProductClass[]>();
  for (const item of all) {
    const list = byParent.get(item.parentCode) ?? [];
    list.push(item);
    byParent.set(item.parentCode, list);
  }
  const nameQuery = keyword.value.trim();
  const tagQuery = tagKeyword.value.trim();
  const selfMatch = (item: ProductClass) => {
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
  const walk = (item: ProductClass): boolean => {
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
  const build = (parentCode: string): ClassRow[] =>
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

const parentOptions = computed(() =>
  (store.db.productClasses ?? [])
    .filter((item) => item.source === 'non_rd' && item.code !== form.code)
    .map((item) => ({
      label: `${levelText(item.level)} ${item.name}`,
      value: item.code,
    })),
);

const queryColumns = [
  { key: 'name', label: '分类名称' },
  { key: 'tag', label: '分类标签' },
  { key: 'code', label: '编码' },
];

function modalTitle() {
  if (readOnly.value) {
    return '分类详情';
  }
  if (isNew.value) {
    return '添加非产研分类';
  }
  return '编辑非产研分类';
}

function levelText(level: number) {
  return ['', '一级', '二级', '三级', '四级', '五级'][level] ?? `第${level}级`;
}

const levelOptions = computed(() => {
  let max = 1;
  for (const item of store.db.productClasses ?? []) {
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

function reset() {
  keyword.value = '';
  tagKeyword.value = '';
  status.value = 'active';
  source.value = 'all';
  level.value = 'all';
}

function openCreate() {
  isNew.value = true;
  readOnly.value = false;
  form.code = '';
  form.level = 1;
  form.name = '';
  form.parentCode = '';
  form.status = 'active';
  form.tag = '';
  open.value = true;
}

function openEdit(record: ProductClass) {
  isNew.value = false;
  readOnly.value = false;
  form.code = record.code;
  form.level = record.level;
  form.name = record.name;
  form.parentCode = record.parentCode;
  form.status = record.status;
  form.tag = record.tag;
  open.value = true;
}

function openDetail(record: ProductClass) {
  openEdit(record);
  readOnly.value = true;
}

function parentName(code: string) {
  return (
    store.db.productClasses.find((item) => item.code === code)?.name ?? '—'
  );
}

function openChild(record: ProductClass) {
  openCreate();
  form.parentCode = record.code;
}

function save() {
  const result = store.saveProductClass({
    code: form.code,
    isNew: isNew.value,
    name: form.name,
    parentCode: form.parentCode,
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
  const result = store.removeProductClass(code);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}
</script>

<template>
  <MdmPage title="类目设置">
    <Space class="mb-3" wrap>
      <Input
        v-model:value="keyword"
        allow-clear
        placeholder="分类名称"
        style="width: 180px"
      />
      <Select
        v-model:value="level"
        :options="levelOptions"
        style="width: 150px"
      />
      <Select
        v-model:value="status"
        :options="statusOptions"
        style="width: 140px"
      />
      <Input
        v-model:value="tagKeyword"
        allow-clear
        placeholder="分类标签"
        style="width: 160px"
      />
      <Select
        v-model:value="source"
        :options="sourceOptions"
        style="width: 140px"
      />
      <Button @click="reset">重置</Button>
      <Button v-if="!locked" type="primary" @click="openCreate">
        添加非产研分类
      </Button>
    </Space>
    <MdmQuery :columns="queryColumns" :rows="tree">
      <template #default="{ rows: shown }">
        <Table :data-source="shown" :pagination="false" row-key="code">
          <Table.Column data-index="name" title="分类名称" />
          <Table.Column data-index="tag" title="分类标签" width="160">
            <template #default="{ record }">
              {{ record.tag || '—' }}
            </template>
          </Table.Column>
          <Table.Column title="分类等级" width="120">
            <template #default="{ record }">
              {{ levelText(record.level) }}
            </template>
          </Table.Column>
          <Table.Column title="状态" width="120">
            <template #default="{ record }">
              <Tag :color="record.status === 'active' ? 'success' : 'default'">
                {{
                  store.enumLabel('recordStatus', record.status, record.status)
                }}
              </Tag>
            </template>
          </Table.Column>
          <Table.Column title="操作" width="240">
            <template #default="{ record }">
              <Button
                v-if="record.source === 'rd'"
                type="link"
                @click="openDetail(record)"
              >
                详情
              </Button>
              <template v-else-if="!locked">
                <Button type="link" @click="openChild(record)">新增子级</Button>
                <Button type="link" @click="openEdit(record)">编辑</Button>
                <Popconfirm title="删除该分类？" @confirm="remove(record.code)">
                  <Button danger type="link">删除</Button>
                </Popconfirm>
              </template>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>
    <Modal
      v-model:open="open"
      :footer="readOnly ? null : undefined"
      :title="modalTitle()"
      @ok="save"
    >
      <FormItem label="分类名称" required>
        <Input v-model:value="form.name" :disabled="readOnly" />
      </FormItem>
      <FormItem label="上级分类">
        <Select
          v-if="!readOnly"
          v-model:value="form.parentCode"
          allow-clear
          option-filter-prop="label"
          :options="parentOptions"
          placeholder="不选则为一级"
          show-search
          style="width: 100%"
        />
        <Input v-else disabled :value="parentName(form.parentCode)" />
      </FormItem>
      <FormItem label="分类标签">
        <Input v-model:value="form.tag" :disabled="readOnly" />
      </FormItem>
      <FormItem label="状态">
        <Select
          v-model:value="form.status"
          :disabled="readOnly"
          :options="formStatusOptions"
          style="width: 100%"
        />
      </FormItem>
      <FormItem v-if="readOnly" label="来源">
        <Input disabled value="产研类" />
      </FormItem>
    </Modal>
  </MdmPage>
</template>
