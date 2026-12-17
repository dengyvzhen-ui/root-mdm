<script lang="ts" setup>
import { computed, reactive, ref } from 'vue';

import {
  Button,
  FormItem,
  Input,
  InputNumber,
  message,
  Modal,
  Select,
  Table,
  Tag,
} from 'ant-design-vue';

import { GOVERNANCE_META } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const open = ref(false);
const form = reactive({
  boxSpec: '',
  productSkuCode: '',
  quote: 0,
  supplierCode: '',
  supplierName: '',
  uom: 'PCS',
});

const productOptions = computed(() =>
  store.db.productSkus
    .filter((item) => item.governance !== 'rejected')
    .map((item) => ({
      label: `${item.code} ${item.name}`,
      value: item.code,
    })),
);

const unitOptions = computed(() =>
  store.db.units.map((item) => ({ label: item.name, value: item.code })),
);

const rows = computed(() =>
  store.db.supplySkus.filter(
    (item) =>
      !form.productSkuCode || item.productSkuCode === form.productSkuCode,
  ),
);

const previewCode = computed(() => {
  if (!form.productSkuCode || !form.supplierCode.trim()) {
    return '';
  }
  return `${form.productSkuCode}-${form.supplierCode.trim().toUpperCase()}`;
});

function show() {
  if (!form.productSkuCode) {
    message.warning('请先搜索并选择 SKU');
    return;
  }
  form.boxSpec = '';
  form.quote = 0;
  form.supplierCode = '';
  form.supplierName = '';
  form.uom = store.db.units[0]?.code ?? 'PCS';
  open.value = true;
}

function submit() {
  const result = store.createSupply({ ...form });
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  open.value = false;
  message.success(result.message);
}
</script>

<template>
  <MdmPage
    description="交付履约域的供应链 SKU：按产品 SKU 与供货关系派生，必挂产品 SKU。一家供应商独立箱规与报价，不与其他供应商共享。销售域不经过此编码。"
    title="供货信息"
  >
    <div class="mb-3 flex flex-wrap items-center gap-3">
      <Select
        v-model:value="form.productSkuCode"
        allow-clear
        show-search
        option-filter-prop="label"
        :options="productOptions"
        placeholder="搜索 SKU"
        style="width: 360px"
      />
      <Button type="primary" @click="show">维护供货</Button>
    </div>
    <Table
      :data-source="rows"
      :pagination="{ pageSize: 8 }"
      row-key="code"
      :scroll="{ x: 980 }"
    >
      <Table.Column data-index="code" title="供应链 SKU" width="200" />
      <Table.Column data-index="productSkuCode" title="SKU" width="160" />
      <Table.Column data-index="supplierName" title="供应商" width="140" />
      <Table.Column data-index="boxSpec" title="箱规" width="120" />
      <Table.Column data-index="quote" title="报价" width="90" />
      <Table.Column data-index="uom" title="单位" width="80" />
      <Table.Column title="状态" width="100">
        <template #default="{ record }">
          <Tag :color="GOVERNANCE_META[record.governance]?.color">
            {{ GOVERNANCE_META[record.governance]?.label }}
          </Tag>
        </template>
      </Table.Column>
    </Table>
    <Modal v-model:open="open" title="维护供货" @ok="submit">
      <FormItem label="供应商编码" required>
        <Input v-model:value="form.supplierCode" />
      </FormItem>
      <FormItem label="供应商名称" required>
        <Input v-model:value="form.supplierName" />
      </FormItem>
      <FormItem label="箱规" required>
        <Input v-model:value="form.boxSpec" />
      </FormItem>
      <FormItem label="报价" required>
        <InputNumber v-model:value="form.quote" :min="0" style="width: 100%" />
      </FormItem>
      <FormItem label="计量单位" required>
        <Select
          v-model:value="form.uom"
          :options="unitOptions"
          style="width: 100%"
        />
      </FormItem>
      <p v-if="previewCode" class="text-sm">供货编码 {{ previewCode }}</p>
    </Modal>
  </MdmPage>
</template>
