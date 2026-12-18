<script lang="ts" setup>
import type { Spu } from '#/mdm/types';

import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';

import {
  Button,
  Drawer,
  FormItem,
  Input,
  message,
  Modal,
  Select,
  Space,
  Table,
  Tag,
} from 'ant-design-vue';

import { GOVERNANCE_META } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const router = useRouter();
const { onPage, pager, resetPage } = usePager();
const open = ref(false);
const creating = ref(false);
const current = ref<null | Spu>(null);
const moveTo = ref('');
const patch = reactive({ brandCode: '', categoryCode: '', name: '' });
const draft = reactive({ brandCode: '', categoryCode: '', name: '' });
const rows = computed(() =>
  store.db.spus.map((item) => ({
    brandText: brandName(item.brandCode),
    categoryText: categoryName(item.categoryCode),
    code: item.code,
    governance: item.governance,
    governanceText: GOVERNANCE_META[item.governance]?.label ?? item.governance,
    name: item.name,
    statusText: statusName(item.lifecycle || 'pending_shelf'),
    trackText: item.track === 'rd' ? '产研' : '非产研',
    version: item.version,
  })),
);

const queryColumns = [
  { key: 'code', label: 'SPU' },
  { key: 'name', label: '名称' },
  { key: 'brandText', label: '品牌' },
  { key: 'categoryText', label: '类目' },
  { key: 'trackText', label: '来源' },
  { key: 'statusText', label: '流转状态' },
];

const brandOptions = computed(() =>
  store.db.brands.map((item) => ({ label: item.name, value: item.code })),
);
const categoryOptions = computed(() =>
  store.db.categories.map((item) => ({ label: item.name, value: item.code })),
);

function statusName(code: string) {
  const centers = Array.isArray(store.db.centerLifecycles)
    ? store.db.centerLifecycles
    : [];
  return centers.find((item) => item.code === code)?.name ?? code;
}

const nextOptions = computed(() => {
  if (!current.value) {
    return [];
  }
  return store.nextStatusOptions(
    'spu',
    current.value.lifecycle || 'pending_shelf',
  );
});

function brandName(code: string) {
  return store.db.brands.find((item) => item.code === code)?.name ?? code;
}

function categoryName(code: string) {
  return store.db.categories.find((item) => item.code === code)?.name ?? code;
}

function openCreate() {
  draft.name = '';
  draft.brandCode = brandOptions.value[0]?.value ?? '';
  draft.categoryCode = categoryOptions.value[0]?.value ?? '';
  creating.value = true;
}

function submitCreate() {
  const result = store.createNonRdSpu({ ...draft });
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  message.success(result.message);
  creating.value = false;
}

function showCode(code: string) {
  const record = store.db.spus.find((item) => item.code === code);
  if (record) {
    show(record);
  }
}

function show(record: Spu) {
  current.value = record;
  patch.name = record.name;
  patch.brandCode = record.brandCode;
  patch.categoryCode = record.categoryCode;
  const next = store.nextStatusOptions(
    'spu',
    record.lifecycle || 'pending_shelf',
  );
  moveTo.value = next[0]?.value ?? '';
  open.value = true;
}

function submitChange() {
  if (!current.value) {
    return;
  }
  const diff: Record<string, string> = {};
  if (patch.name !== current.value.name) {
    diff.name = patch.name;
  }
  if (patch.brandCode !== current.value.brandCode) {
    diff.brandCode = patch.brandCode;
  }
  if (patch.categoryCode !== current.value.categoryCode) {
    diff.categoryCode = patch.categoryCode;
  }
  const result = store.requestMasterChange('spu', current.value.code, diff);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
  open.value = false;
}

function submitMove() {
  if (!current.value) {
    return;
  }
  const result = store.requestStatusMove(
    'spu',
    current.value.code,
    moveTo.value,
  );
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
  open.value = false;
}
</script>

<template>
  <MdmPage title="SPU">
    <div class="mb-3 flex items-center justify-end">
      <Space>
        <Button type="link" @click="router.push('/mdm/product/wizard')">
          商品创建
        </Button>
        <Button type="primary" @click="openCreate">新建非产研 SPU</Button>
      </Space>
    </div>
    <MdmQuery :columns="queryColumns" :reset-page="resetPage" :rows="rows">
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="code"
          @change="onPage"
        >
          <Table.Column data-index="code" title="SPU" width="170" />
          <Table.Column data-index="name" title="名称" />
          <Table.Column data-index="brandText" title="品牌" width="140" />
          <Table.Column data-index="categoryText" title="类目" width="140" />
          <Table.Column data-index="trackText" title="来源" width="100" />
          <Table.Column data-index="statusText" title="流转状态" width="110" />
          <Table.Column data-index="version" title="版本" width="80" />
          <Table.Column title="状态" width="110">
            <template #default="{ record }">
              <Tag :color="GOVERNANCE_META[record.governance]?.color">
                {{ record.governanceText }}
              </Tag>
            </template>
          </Table.Column>
          <Table.Column title="操作" width="100">
            <template #default="{ record }">
              <Button type="link" @click="showCode(record.code)">
                申请变更
              </Button>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>

    <Modal v-model:open="creating" title="新建非产研 SPU" @ok="submitCreate">
      <FormItem label="名称" required>
        <Input v-model:value="draft.name" placeholder="例如：线下礼盒套装" />
      </FormItem>
      <FormItem label="品牌" required>
        <Select v-model:value="draft.brandCode" :options="brandOptions" />
      </FormItem>
      <FormItem label="类目" required>
        <Select v-model:value="draft.categoryCode" :options="categoryOptions" />
      </FormItem>
    </Modal>

    <Drawer v-model:open="open" title="申请变更 SPU" width="480">
      <FormItem label="名称">
        <Input v-model:value="patch.name" />
      </FormItem>
      <FormItem label="品牌">
        <Select v-model:value="patch.brandCode" :options="brandOptions" />
      </FormItem>
      <FormItem label="类目">
        <Select v-model:value="patch.categoryCode" :options="categoryOptions" />
      </FormItem>
      <FormItem label="下一状态">
        <Select v-model:value="moveTo" :options="nextOptions" />
      </FormItem>
      <Space>
        <Button type="primary" @click="submitChange">提交审批</Button>
        <Button @click="submitMove">流转</Button>
      </Space>
    </Drawer>
  </MdmPage>
</template>
