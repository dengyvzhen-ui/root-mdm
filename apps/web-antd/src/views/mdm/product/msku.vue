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
  Tag,
} from 'ant-design-vue';

import { GOVERNANCE_META } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const bizOptions = computed(() => store.enumOptions('mskuBiz'));
const { onPage, pager, resetPage } = usePager();
const open = ref(false);
const form = reactive({
  bizStatus: '未上架',
  code: 'MSKU-DY-PUMP-WH',
  productSkuCode: 'PSKU-PUMP-WH',
  shop: '抖音商城',
  site: 'CN',
  supplySkuCode: '',
});

const productOptions = computed(() =>
  store.db.productSkus
    .filter((item) => item.authoritative)
    .map((item) => ({
      label: `${item.code} ${item.name}`,
      value: item.code,
    })),
);

const supplyOptions = computed(() =>
  store.db.supplySkus
    .filter(
      (item) =>
        item.authoritative && item.productSkuCode === form.productSkuCode,
    )
    .map((item) => ({
      label: `${item.code} / ${item.supplierName}`,
      value: item.code,
    })),
);

const rows = computed(() =>
  (Array.isArray(store.db.mskus) ? store.db.mskus : []).map((item) => ({
    bizStatus: item.bizStatus,
    code: item.code,
    governance: item.governance,
    governanceText: GOVERNANCE_META[item.governance]?.label ?? item.governance,
    listingStatus: item.listingStatus,
    productSkuCode: item.productSkuCode,
    shop: item.shop,
    site: item.site,
    supplySkuCode: item.supplySkuCode || '—',
  })),
);

const queryColumns = [
  { key: 'code', label: 'MSKU' },
  { key: 'shop', label: '店铺' },
  { key: 'site', label: '站点' },
  { key: 'productSkuCode', label: '产品 SKU' },
  { key: 'bizStatus', label: '业务状态' },
];

function submit() {
  const result = store.bindMsku({ ...form });
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  message.success(result.message);
}
</script>

<template>
  <MdmPage title="MSKU">
    <Button class="mb-3" type="primary" @click="open = true">绑定 MSKU</Button>
    <MdmQuery :columns="queryColumns" :reset-page="resetPage" :rows="rows">
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="code"
          @change="onPage"
        >
          <Table.Column data-index="code" title="MSKU" width="170" />
          <Table.Column data-index="shop" title="店铺" />
          <Table.Column data-index="site" title="站点" width="80" />
          <Table.Column
            data-index="supplySkuCode"
            title="交付履约关联"
            width="170"
          />
          <Table.Column
            data-index="productSkuCode"
            title="产品 SKU"
            width="160"
          />
          <Table.Column data-index="bizStatus" title="业务状态" width="100" />
          <Table.Column data-index="listingStatus" title="上下架" width="160" />
          <Table.Column title="治理" width="100">
            <template #default="{ record }">
              <Tag :color="GOVERNANCE_META[record.governance]?.color">
                {{ record.governanceText }}
              </Tag>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>
    <Modal v-model:open="open" title="回传店铺关联" @ok="submit">
      <FormItem label="MSKU" required>
        <Input v-model:value="form.code" />
      </FormItem>
      <FormItem label="店铺" required>
        <Input v-model:value="form.shop" />
      </FormItem>
      <FormItem label="站点" required>
        <Input v-model:value="form.site" />
      </FormItem>
      <FormItem label="产品 SKU" required>
        <Select
          v-model:value="form.productSkuCode"
          :options="productOptions"
          show-search
          option-filter-prop="label"
          style="width: 100%"
        />
      </FormItem>
      <FormItem label="交付履约关联">
        <Select
          v-model:value="form.supplySkuCode"
          allow-clear
          :options="supplyOptions"
          placeholder="按营销需求关联，可空"
          style="width: 100%"
        />
      </FormItem>
      <FormItem label="营销域业务状态">
        <Select v-model:value="form.bizStatus" :options="bizOptions" />
      </FormItem>
      <FormItem label="上下架">
        <Input disabled value="由电商中台维护" />
      </FormItem>
    </Modal>
  </MdmPage>
</template>
