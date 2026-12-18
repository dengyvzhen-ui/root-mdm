<script lang="ts" setup>
import type { ProductType } from '#/mdm/types';

import { computed, reactive, ref } from 'vue';

import {
  Button,
  Checkbox,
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

import { SKU_PANES } from '#/mdm/sku-template';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const locked = true;
const { onPage, pager, resetPage } = usePager();
const selected = ref('');
const open = ref(false);
const isNew = ref(true);
const form = reactive({
  code: '',
  creatable: true,
  name: '',
  panes: ['basic'] as string[],
  parentCode: '',
  shortCode: '',
});

const parentOptions = computed(() => [
  { label: '无（一级类型）', value: '' },
  ...(store.db.productTypes ?? [])
    .filter((item) => item.code !== form.code)
    .map((item) => ({ label: item.name, value: item.code })),
]);

const paneOptions = SKU_PANES.map((item) => ({
  label: item.label,
  value: item.key,
}));

const rows = computed(() => {
  if (!selected.value) {
    return (store.db.productTypes ?? []).filter((item) => !item.parentCode);
  }
  const children = (store.db.productTypes ?? []).filter(
    (item) => item.parentCode === selected.value,
  );
  if (children.length > 0) {
    return children;
  }
  const self = (store.db.productTypes ?? []).find(
    (item) => item.code === selected.value,
  );
  return self ? [self] : [];
});

const tree = computed(() => {
  const walk = (
    parentCode: string,
    depth: number,
  ): Array<ProductType & { depth: number }> =>
    (store.db.productTypes ?? [])
      .filter((item) => item.parentCode === parentCode)
      .flatMap((item) => [{ ...item, depth }, ...walk(item.code, depth + 1)]);
  return walk('', 0);
});

const viewRows = computed(() =>
  rows.value.map((item) => ({
    code: item.code,
    creatable: item.creatable,
    creatableText: item.creatable ? '可创建' : '上游同步',
    name: item.name,
    parentName: parentName(item.parentCode),
    shortCode: item.shortCode,
  })),
);

const queryColumns = [
  { key: 'parentName', label: '上级分类' },
  { key: 'name', label: '分类名称' },
  { key: 'shortCode', label: '简码' },
  { key: 'creatableText', label: '创建' },
  { key: 'code', label: '编码' },
];

function parentName(code: string) {
  if (!code) {
    return '—';
  }
  return (
    (store.db.productTypes ?? []).find((item) => item.code === code)?.name ??
    code
  );
}

function openCreate() {
  isNew.value = true;
  form.code = '';
  form.name = '';
  form.shortCode = '';
  form.parentCode = selected.value;
  form.creatable = true;
  form.panes = ['basic'];
  open.value = true;
}

function openEdit(record: ProductType) {
  isNew.value = false;
  form.code = record.code;
  form.name = record.name;
  form.shortCode = record.shortCode;
  form.parentCode = record.parentCode;
  form.creatable = record.creatable;
  form.panes = [...record.panes];
  open.value = true;
}

function save() {
  const result = store.saveProductType(
    {
      code: form.code,
      creatable: form.creatable,
      createdAt: '',
      name: form.name,
      panes: [...form.panes],
      parentCode: form.parentCode,
      shortCode: form.shortCode,
    },
    isNew.value,
  );
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  open.value = false;
  message.success(result.message);
}

function remove(code: string) {
  const result = store.removeProductType(code);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  if (selected.value === code) {
    selected.value = '';
  }
  message.success(result.message);
}
</script>

<template>
  <MdmPage title="产品类型">
    <div class="grid gap-4 lg:grid-cols-[240px_1fr]">
      <div class="rounded border p-2">
        <button
          class="mb-1 w-full rounded px-2 py-1 text-left text-sm"
          :class="selected === '' ? 'bg-primary/10' : ''"
          type="button"
          @click="selected = ''"
        >
          全部一级
        </button>
        <button
          v-for="item in tree"
          :key="item.code"
          class="mb-1 w-full rounded px-2 py-1 text-left text-sm"
          :class="selected === item.code ? 'bg-primary/10 font-medium' : ''"
          :style="{ paddingLeft: `${8 + item.depth * 16}px` }"
          type="button"
          @click="selected = item.code"
        >
          {{ item.name }}
        </button>
      </div>
      <div>
        <Space v-if="!locked" class="mb-3">
          <Button type="primary" @click="openCreate">添加分类</Button>
        </Space>
        <MdmQuery
          :columns="queryColumns"
          :reset-page="resetPage"
          :rows="viewRows"
        >
          <template #default="{ rows: shown }">
            <Table
              :data-source="shown"
              :pagination="pager"
              row-key="code"
              @change="onPage"
            >
              <Table.Column data-index="parentName" title="上级分类" />
              <Table.Column data-index="name" title="分类名称" />
              <Table.Column data-index="shortCode" title="简码" width="100" />
              <Table.Column title="创建" width="110">
                <template #default="{ record }">
                  <Tag :color="record.creatable ? 'green' : 'default'">
                    {{ record.creatableText }}
                  </Tag>
                </template>
              </Table.Column>
              <Table.Column v-if="!locked" title="操作" width="140">
                <template #default="{ record }">
                  <Button type="link" @click="openEdit(record)">编辑</Button>
                  <Popconfirm
                    title="删除该类型？"
                    @confirm="remove(record.code)"
                  >
                    <Button danger type="link">删除</Button>
                  </Popconfirm>
                </template>
              </Table.Column>
            </Table>
          </template>
        </MdmQuery>
      </div>
    </div>

    <Modal
      v-model:open="open"
      :title="isNew ? '添加分类' : '编辑分类'"
      @ok="save"
    >
      <FormItem label="上级分类">
        <Select
          v-model:value="form.parentCode"
          :options="parentOptions"
          style="width: 100%"
        />
      </FormItem>
      <FormItem label="分类名称" required>
        <Input v-model:value="form.name" />
      </FormItem>
      <FormItem label="简码" required>
        <Input v-model:value="form.shortCode" :disabled="!isNew" />
      </FormItem>
      <FormItem label="允许创建">
        <Switch v-model:checked="form.creatable" />
      </FormItem>
      <FormItem label="创建页签">
        <Checkbox.Group v-model:value="form.panes" :options="paneOptions" />
      </FormItem>
    </Modal>
  </MdmPage>
</template>
