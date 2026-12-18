<script lang="ts" setup>
import type { MaterialItem } from '#/mdm/types';

import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';

import {
  Button,
  FormItem,
  message,
  Modal,
  Select,
  Table,
  Tag,
} from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const router = useRouter();
const { onPage, pager, resetPage } = usePager();
const open = ref(false);
const current = ref('');
const form = reactive({
  categoryCode: '',
  typeCode: '',
});

const nodes = computed(() =>
  store.db.basicNodes.filter((item) => item.scope === 'material'),
);

function optionsOf(kind: 'category' | 'type') {
  return nodes.value
    .filter((item) => item.kind === kind)
    .map((item) => ({
      label: `${item.source === 'sync' ? '底层' : '上层'} ${item.name}`,
      value: item.code,
    }));
}

function nameOf(code: string) {
  return nodes.value.find((item) => item.code === code)?.name ?? '—';
}

const viewRows = computed(() =>
  store.db.materials.map((item) => ({
    categoryText: nameOf(item.categoryCode),
    code: item.code,
    name: item.name,
    spec: item.spec,
    status: item.status,
    statusText: store.enumLabel('recordStatus', item.status, item.status),
    supplierName: item.supplierName,
    typeText: nameOf(item.typeCode),
  })),
);

const queryColumns = [
  { key: 'code', label: '物料编码' },
  { key: 'name', label: '名称' },
  { key: 'spec', label: '规格' },
  { key: 'supplierName', label: '供应商' },
  { key: 'categoryText', label: '类目' },
  { key: 'typeText', label: '类型' },
  { key: 'statusText', label: '状态' },
];

function openByCode(code: string) {
  const record = store.db.materials.find((item) => item.code === code);
  if (record) {
    openTag(record);
  }
}

function openTag(record: MaterialItem) {
  current.value = record.code;
  form.categoryCode = record.categoryCode;
  form.typeCode = record.typeCode;
  open.value = true;
}

function save() {
  const result = store.saveMaterialTag(
    current.value,
    form.categoryCode,
    form.typeCode,
  );
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  open.value = false;
  message.success(result.message);
}
</script>

<template>
  <MdmPage title="物料列表">
    <Button
      class="mb-3"
      type="primary"
      @click="router.push('/mdm/material/create')"
    >
      物料创建
    </Button>
    <MdmQuery :columns="queryColumns" :reset-page="resetPage" :rows="viewRows">
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="code"
          @change="onPage"
        >
          <Table.Column data-index="code" title="物料编码" width="140" />
          <Table.Column data-index="name" title="名称" />
          <Table.Column data-index="spec" title="规格" width="140" />
          <Table.Column data-index="supplierName" title="供应商" width="140" />
          <Table.Column data-index="categoryText" title="类目" width="140" />
          <Table.Column data-index="typeText" title="类型" width="140" />
          <Table.Column title="状态" width="100">
            <template #default="{ record }">
              <Tag :color="record.status === 'active' ? 'success' : 'default'">
                {{ record.statusText }}
              </Tag>
            </template>
          </Table.Column>
          <Table.Column title="操作" width="90">
            <template #default="{ record }">
              <Button type="link" @click="openByCode(record.code)">打标</Button>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>
    <Modal v-model:open="open" title="物料打标" @ok="save">
      <FormItem label="类目" required>
        <Select
          v-model:value="form.categoryCode"
          option-filter-prop="label"
          :options="optionsOf('category')"
          show-search
          style="width: 100%"
        />
      </FormItem>
      <FormItem label="类型" required>
        <Select
          v-model:value="form.typeCode"
          option-filter-prop="label"
          :options="optionsOf('type')"
          show-search
          style="width: 100%"
        />
      </FormItem>
    </Modal>
  </MdmPage>
</template>
