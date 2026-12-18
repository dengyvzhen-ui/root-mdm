<script lang="ts" setup>
import type { RefItem, RefKind } from '#/mdm/types';

import { computed, reactive, ref, watch } from 'vue';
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
  Switch,
  Table,
  Tag,
} from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const route = useRoute();
const store = useMdmStore();
const { onPage, pager, resetPage } = usePager();

const kindMap: Record<string, RefKind> = {
  MdmAttribute: 'attribute',
  MdmBrand: 'brand',
  MdmCategory: 'category',
  MdmColor: 'color',
  MdmSize: 'size',
  MdmUnit: 'unit',
};

const meta: Record<
  RefKind,
  { desc: string; extra: string; parent?: boolean; title: string }
> = {
  attribute: {
    desc: '属性字典属于参考层，主档只保存引用，不把属性值写进编码。',
    extra: '类型',
    title: '属性',
  },
  brand: {
    desc: '品牌由基础资料维护。SPU 只存品牌编码。',
    extra: '说明',
    title: '品牌',
  },
  category: {
    desc: '类目在参考层维护成树。主档保存类目编码。',
    extra: '说明',
    parent: true,
    title: '类目',
  },
  color: {
    desc: '色码在商品域内唯一。',
    extra: '色值',
    title: '色码',
  },
  size: {
    desc: '尺码在商品域内唯一。',
    extra: '适用说明',
    title: '尺码',
  },
  unit: {
    desc: '计量单位在域内唯一。供应链 SKU 只存单位编码。',
    extra: '符号',
    title: '计量单位',
  },
};

const kind = computed(() => kindMap[String(route.name)] ?? 'brand');
const info = computed(() => meta[kind.value]);
const rows = computed(() => {
  const table = {
    attribute: store.db.attributes,
    brand: store.db.brands,
    category: store.db.categories,
    color: store.db.colors,
    size: store.db.sizes,
    unit: store.db.units,
  };
  return table[kind.value];
});

const open = ref(false);
const editing = ref(false);
const form = reactive<RefItem>({
  code: '',
  enabled: true,
  extra: '',
  name: '',
  parentCode: '',
});

const parentOptions = computed(() =>
  rows.value.map((item) => ({
    label: `${item.name}（${item.code}）`,
    value: item.code,
  })),
);

function create() {
  editing.value = false;
  Object.assign(form, {
    code: '',
    enabled: true,
    extra: '',
    name: '',
    parentCode: '',
  });
  open.value = true;
}

function edit(record: RefItem) {
  editing.value = true;
  Object.assign(form, record);
  open.value = true;
}

function save() {
  const result = store.upsertRef(kind.value, { ...form });
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  message.success(result.message);
}

function remove(code: string) {
  const result = store.removeRef(kind.value, code);
  if (result.ok) {
    message.success(result.message);
  } else {
    message.error(result.message);
  }
}

watch(kind, () => {
  open.value = false;
});
</script>

<template>
  <MdmPage :title="info.title">
    <div class="mb-3">
      <Button type="primary" @click="create">新增</Button>
    </div>
    <MdmQuery
      :columns="[
        { key: 'code', label: '编码' },
        { key: 'name', label: '名称' },
        { key: 'parentCode', label: '上级编码' },
        { key: 'extra', label: info.extra },
      ]"
      :reset-page="resetPage"
      :rows="rows"
    >
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="code"
          @change="onPage"
        >
          <Table.Column data-index="code" title="编码" width="160" />
          <Table.Column data-index="name" title="名称" />
          <Table.Column
            v-if="info.parent"
            data-index="parentCode"
            title="上级编码"
            width="160"
          />
          <Table.Column data-index="extra" :title="info.extra" />
          <Table.Column data-index="enabled" title="状态" width="100">
            <template #default="{ record }">
              <Tag :color="record.enabled ? 'green' : 'default'">
                {{ record.enabled ? '启用' : '停用' }}
              </Tag>
            </template>
          </Table.Column>
          <Table.Column title="操作" width="160">
            <template #default="{ record }">
              <Space>
                <Button type="link" @click="edit(record)">编辑</Button>
                <Popconfirm
                  title="删除这条参考数据？"
                  @confirm="remove(record.code)"
                >
                  <Button danger type="link">删除</Button>
                </Popconfirm>
              </Space>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>

    <Modal
      v-model:open="open"
      :title="editing ? `编辑${info.title}` : `新增${info.title}`"
      @ok="save"
    >
      <FormItem label="编码" required>
        <Input v-model:value="form.code" :disabled="editing" />
      </FormItem>
      <FormItem label="名称" required>
        <Input v-model:value="form.name" />
      </FormItem>
      <FormItem v-if="info.parent" label="上级">
        <Select
          v-model:value="form.parentCode"
          allow-clear
          :options="parentOptions"
          style="width: 100%"
        />
      </FormItem>
      <FormItem :label="info.extra">
        <Input v-model:value="form.extra" />
      </FormItem>
      <FormItem label="启用">
        <Switch v-model:checked="form.enabled" />
      </FormItem>
    </Modal>
  </MdmPage>
</template>
