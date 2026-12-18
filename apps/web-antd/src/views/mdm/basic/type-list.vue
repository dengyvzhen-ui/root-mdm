<script lang="ts" setup>
import { computed, reactive, ref, watch } from 'vue';

import {
  Button,
  FormItem,
  Input,
  message,
  Modal,
  Select,
  Space,
  Table,
} from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const { onPage, pager, resetPage } = usePager();
const level = ref<'all' | number>('all');
const open = ref(false);
const form = reactive({
  childCodes: [] as string[],
  code: '',
  level: 1 as 1 | 2 | 3,
  name: '',
  parentCodes: [] as string[],
});

const levelOptions = computed(() =>
  store.enumOptions('typeLevel').map((item) => ({
    label: item.label,
    value: Number(item.value),
  })),
);
const levelFilterOptions = computed(() => [
  { label: '全部分类等级', value: 'all' as const },
  ...levelOptions.value,
]);

const rows = computed(() =>
  [...store.db.skuCategories]
    .filter((item) => level.value === 'all' || item.level === level.value)
    .toSorted(
      (a, b) => a.level - b.level || a.name.localeCompare(b.name, 'zh'),
    ),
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

function parentsOf(code: string, level: number) {
  return store.db.skuCategories
    .filter(
      (item) => item.level === level - 1 && item.childCodes.includes(code),
    )
    .map((item) => item.code);
}

function levelText(level: number) {
  return ['', '一级类型', '二级类型', '三级类型'][level] ?? '';
}

const viewRows = computed(() =>
  rows.value.map((item) => ({
    childText: names(item.childCodes),
    code: item.code,
    levelText: levelText(item.level),
    name: item.name,
    parentText: names(parentsOf(item.code, item.level)),
  })),
);

const queryColumns = [
  { key: 'code', label: '编码' },
  { key: 'name', label: '名称' },
  { key: 'levelText', label: '等级' },
  { key: 'parentText', label: '所属上级' },
  { key: 'childText', label: '下级类型' },
];

const categories = computed(() =>
  Array.isArray(store.db.skuCategories) ? store.db.skuCategories : [],
);

const parentOptions = computed(() => {
  const parentLevel = form.level - 1;
  if (parentLevel < 1) {
    return [];
  }
  return categories.value
    .filter((item) => item.level === parentLevel)
    .map((item) => ({
      label: `${item.name} ${item.code}`,
      value: item.code,
    }));
});

const childOptions = computed(() => {
  const childLevel = form.level + 1;
  if (childLevel > 3) {
    return [];
  }
  return categories.value
    .filter((item) => item.level === childLevel)
    .map((item) => ({
      label: `${item.name} ${item.code}`,
      value: item.code,
    }));
});

watch(
  () => form.level,
  () => {
    form.parentCodes = [];
    form.childCodes = [];
  },
);

function pickedLevel(value: number): 1 | 2 | 3 {
  if (value === 2) {
    return 2;
  }
  if (value === 3) {
    return 3;
  }
  return 1;
}

function openCreate() {
  form.level = level.value === 'all' ? 1 : pickedLevel(level.value);
  form.code = '';
  form.name = '';
  form.parentCodes = [];
  form.childCodes = [];
  open.value = true;
}

function save() {
  if (form.level > 1 && form.parentCodes.length === 0) {
    message.error('请选择所属上级');
    return Promise.reject(new Error('请选择所属上级'));
  }
  const result = store.saveCategory({
    childCodes: form.childCodes,
    code: form.code,
    isNew: true,
    level: form.level,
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
</script>

<template>
  <MdmPage title="类型列表">
    <Space class="mb-3" wrap>
      <Button type="primary" @click="openCreate">新增类型</Button>
      <Select
        v-model:value="level"
        :options="levelFilterOptions"
        style="width: 160px"
      />
    </Space>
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
          <Table.Column data-index="levelText" title="等级" width="120" />
          <Table.Column data-index="parentText" title="所属上级" width="220" />
          <Table.Column data-index="childText" title="下级类型" />
        </Table>
      </template>
    </MdmQuery>
    <Modal v-model:open="open" title="新增类型" @ok="save">
      <FormItem label="等级" required>
        <Select
          v-model:value="form.level"
          :options="levelOptions"
          style="width: 100%"
        />
      </FormItem>
      <FormItem label="编码" required>
        <Input v-model:value="form.code" />
      </FormItem>
      <FormItem label="名称" required>
        <Input v-model:value="form.name" />
      </FormItem>
      <FormItem v-if="form.level > 1" label="所属上级" required>
        <Select
          v-model:value="form.parentCodes"
          mode="multiple"
          option-filter-prop="label"
          :options="parentOptions"
          show-search
          style="width: 100%"
        />
      </FormItem>
      <FormItem v-if="form.level < 3" label="下级类型">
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
