<script lang="ts" setup>
import type { SkuCategory } from '#/mdm/types';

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
  Table,
} from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const route = useRoute();
const store = useMdmStore();
const locked = true;
const { onPage, pager, resetPage } = usePager();
const open = ref(false);
const isNew = ref(true);
const form = reactive({
  childCodes: [] as string[],
  code: '',
  name: '',
  parentCodes: [] as string[],
});

const level = computed(() => {
  if (route.path.endsWith('/l3')) {
    return 3 as const;
  }
  if (route.path.endsWith('/l2')) {
    return 2 as const;
  }
  return 1 as const;
});

const title = computed(
  () => ['', '一级类型', '二级类型', '三级类型'][level.value] ?? '类型',
);

const rows = computed(() =>
  store.db.skuCategories.filter((item) => item.level === level.value),
);

const childLevel = computed(() => (level.value + 1) as 2 | 3);
const parentLevel = computed(() => (level.value - 1) as 1 | 2);

const childOptions = computed(() =>
  store.db.skuCategories
    .filter((item) => item.level === childLevel.value)
    .map((item) => ({ label: `${item.name} ${item.code}`, value: item.code })),
);

const parentOptions = computed(() =>
  store.db.skuCategories
    .filter((item) => item.level === parentLevel.value)
    .map((item) => ({ label: `${item.name} ${item.code}`, value: item.code })),
);

watch(
  () => route.path,
  () => {
    open.value = false;
  },
);

function names(codes: string[]) {
  if (codes.length === 0) {
    return '—';
  }
  return codes
    .map(
      (code) =>
        store.db.skuCategories.find((item) => item.code === code)?.name ?? code,
    )
    .join('、');
}

function parentsOf(code: string) {
  return store.db.skuCategories
    .filter(
      (item) =>
        item.level === parentLevel.value && item.childCodes.includes(code),
    )
    .map((item) => item.code);
}

function openCreate() {
  isNew.value = true;
  form.code = '';
  form.name = '';
  form.childCodes = [];
  form.parentCodes = [];
  open.value = true;
}

function openEdit(record: SkuCategory) {
  isNew.value = false;
  form.code = record.code;
  form.name = record.name;
  form.childCodes = [...record.childCodes];
  form.parentCodes = parentsOf(record.code);
  open.value = true;
}

function save() {
  const result = store.saveCategory({
    childCodes: form.childCodes,
    code: form.code,
    isNew: isNew.value,
    level: level.value,
    name: form.name,
    parentCodes: form.parentCodes,
  });
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  open.value = false;
  message.success(result.message);
}

const viewRows = computed(() =>
  rows.value.map((item) => ({
    childText: names(item.childCodes),
    code: item.code,
    createdAt: item.createdAt,
    name: item.name,
    parentText: names(parentsOf(item.code)),
  })),
);

const queryColumns = [
  { key: 'code', label: '编码' },
  { key: 'name', label: '名称' },
  { key: 'parentText', label: '所属上级' },
  { key: 'childText', label: '下级类型' },
  { key: 'createdAt', label: '创建时间' },
];

function remove(code: string) {
  const result = store.removeCategory(code);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}
</script>

<template>
  <MdmPage :title="title">
    <Button class="mb-3" type="primary" @click="openCreate">新增类型</Button>
    <MdmQuery :columns="queryColumns" :reset-page="resetPage" :rows="viewRows">
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="code"
          @change="onPage"
        >
          <Table.Column data-index="code" title="编码" width="120" />
          <Table.Column data-index="name" title="名称" width="160" />
          <Table.Column
            v-if="level > 1"
            data-index="parentText"
            title="所属上级"
            width="220"
          />
          <Table.Column
            v-if="level < 3"
            data-index="childText"
            title="下级类型"
          />
          <Table.Column data-index="createdAt" title="创建时间" width="180" />
          <Table.Column v-if="!locked" title="操作" width="140">
            <template #default="{ record }">
              <Button type="link" @click="openEdit(record)">编辑</Button>
              <Popconfirm title="删除该类型？" @confirm="remove(record.code)">
                <Button danger type="link">删除</Button>
              </Popconfirm>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>
    <Modal
      v-model:open="open"
      :title="isNew ? `添加${title}` : `编辑${title}`"
      @ok="save"
    >
      <FormItem label="编码" required>
        <Input v-model:value="form.code" :disabled="!isNew" />
      </FormItem>
      <FormItem label="名称" required>
        <Input v-model:value="form.name" />
      </FormItem>
      <FormItem v-if="level > 1" label="所属上级">
        <Select
          v-model:value="form.parentCodes"
          mode="multiple"
          option-filter-prop="label"
          :options="parentOptions"
          show-search
          style="width: 100%"
        />
      </FormItem>
      <FormItem v-if="level < 3" label="下级类型">
        <Select
          v-model:value="form.childCodes"
          mode="multiple"
          option-filter-prop="label"
          :options="childOptions"
          show-search
          style="width: 100%"
        />
      </FormItem>
    </Modal>
  </MdmPage>
</template>
