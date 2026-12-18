<script lang="ts" setup>
import { computed, reactive, ref } from 'vue';

import {
  Button,
  FormItem,
  Input,
  message,
  Modal,
  Select,
  Table,
} from 'ant-design-vue';

import { supplyFieldValue } from '#/mdm/phase';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import SkuViewDrawer from '../components/SkuViewDrawer.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const { onPage, pager, resetPage } = usePager();
const open = ref(false);
const detailOpen = ref(false);
const detailCode = ref('');
const editingCode = ref('');
const form = reactive({
  productSkuCode: '',
  supplierName: '',
  uom: '',
});

const productOptions = computed(() =>
  store.db.productSkus
    .filter((item) => item.authoritative)
    .map((item) => ({
      label: `${item.code} ${item.name}`,
      value: item.code,
    })),
);

const unitOptions = computed(() =>
  store.db.units.map((item) => ({
    label: `${item.name} ${item.code}`,
    value: item.code,
  })),
);

const supplyFields = computed(() =>
  store.db.fieldDefs.filter(
    (item) => item.kind === 'element' && item.flex1.trim() === '供货信息',
  ),
);

const rows = computed(() =>
  store.db.supplySkus.map((item) => {
    const view: Record<string, string> = {
      code: item.code,
      productSkuCode: item.productSkuCode,
    };
    for (const field of supplyFields.value) {
      view[field.code] = supplyFieldValue(item, field.code);
    }
    return view;
  }),
);

const queryColumns = computed(() => [
  { key: 'code', label: '供货SKU' },
  { key: 'productSkuCode', label: 'SKU' },
  ...supplyFields.value.map((item) => ({ key: item.code, label: item.name })),
]);

function showCreate() {
  editingCode.value = '';
  form.productSkuCode = '';
  form.supplierName = '';
  form.uom = store.db.units[0]?.code ?? 'PCS';
  open.value = true;
}

function showEdit(code: string) {
  const row = store.db.supplySkus.find((item) => item.code === code);
  if (!row) {
    return;
  }
  editingCode.value = row.code;
  form.productSkuCode = row.productSkuCode;
  form.supplierName = row.supplierName;
  form.uom = row.uom;
  open.value = true;
}

function submit() {
  if (editingCode.value) {
    const result = store.updateSupplyExtras(editingCode.value, {
      supplyUnit: form.uom,
      supplyVendor: form.supplierName,
    });
    if (!result.ok) {
      message.error(result.message);
      return Promise.reject(new Error(result.message));
    }
    open.value = false;
    message.success(result.message);
    return;
  }
  const result = store.createSupply({
    boxSpec: '',
    extras: {
      supplyUnit: form.uom,
      supplyVendor: form.supplierName,
    },
    productSkuCode: form.productSkuCode,
    quote: 0,
    supplierCode: '',
    supplierName: form.supplierName,
    uom: form.uom,
  });
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  open.value = false;
  message.success(result.message);
}

function showDetail(code: string) {
  detailCode.value = code;
  detailOpen.value = true;
}
</script>

<template>
  <MdmPage title="供货信息">
    <Button class="mb-3" type="primary" @click="showCreate">维护供货</Button>
    <MdmQuery :columns="queryColumns" :reset-page="resetPage" :rows="rows">
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="code"
          :scroll="{ x: 860 }"
          @change="onPage"
        >
          <Table.Column data-index="code" title="供货SKU" width="200" />
          <Table.Column data-index="productSkuCode" title="SKU" width="160" />
          <Table.Column
            v-for="field in supplyFields"
            :key="field.code"
            :data-index="field.code"
            :title="field.name"
            width="140"
          />
          <Table.Column title="操作" width="140">
            <template #default="{ record }">
              <Button type="link" @click="showEdit(record.code)">维护</Button>
              <Button type="link" @click="showDetail(record.productSkuCode)">
                详情
              </Button>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>
    <Modal v-model:open="open" :title="editingCode || '维护供货'" @ok="submit">
      <FormItem v-if="!editingCode" label="SKU" required>
        <Select
          v-model:value="form.productSkuCode"
          option-filter-prop="label"
          :options="productOptions"
          show-search
          style="width: 100%"
        />
      </FormItem>
      <FormItem label="供应商" required>
        <Input v-model:value="form.supplierName" />
      </FormItem>
      <FormItem label="单位" required>
        <Select
          v-model:value="form.uom"
          :options="unitOptions"
          style="width: 100%"
        />
      </FormItem>
    </Modal>
    <SkuViewDrawer v-model:open="detailOpen" :code="detailCode" />
  </MdmPage>
</template>
