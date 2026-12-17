<script lang="ts" setup>
import { computed, reactive, ref } from 'vue';

import {
  Alert,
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

const store = useMdmStore();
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
  <MdmPage
    description="销售域：产品 SKU 一对多 MSKU，MSKU 唯一绑定产品 SKU，映射规则归属渠道中台。交付履约域的供应链 SKU 按营销需求关联对应 MSKU，不是销售链的上游。"
    title="MSKU"
  >
    <Alert
      class="mb-3"
      message="业务状态只在店铺域生效，下单和补货卡控以产品 SKU 的生命周期为准。"
      show-icon
      type="info"
    />
    <Button class="mb-3" type="primary" @click="open = true">绑定 MSKU</Button>
    <Table
      :data-source="store.db.mskus"
      :pagination="{ pageSize: 8 }"
      row-key="code"
    >
      <Table.Column data-index="code" title="MSKU" width="170" />
      <Table.Column data-index="shop" title="店铺" />
      <Table.Column data-index="site" title="站点" width="80" />
      <Table.Column title="交付履约关联" width="170">
        <template #default="{ record }">
          {{ record.supplySkuCode || '—' }}
        </template>
      </Table.Column>
      <Table.Column data-index="productSkuCode" title="产品 SKU" width="160" />
      <Table.Column data-index="bizStatus" title="业务状态" width="100" />
      <Table.Column data-index="listingStatus" title="上下架" width="160" />
      <Table.Column title="治理" width="100">
        <template #default="{ record }">
          <Tag :color="GOVERNANCE_META[record.governance]?.color">
            {{ GOVERNANCE_META[record.governance]?.label }}
          </Tag>
        </template>
      </Table.Column>
    </Table>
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
        <Select
          v-model:value="form.bizStatus"
          :options="
            ['未上架', '在售', '清仓', '停补'].map((item) => ({
              label: item,
              value: item,
            }))
          "
        />
      </FormItem>
      <FormItem label="上下架">
        <Input disabled value="由电商中台维护" />
      </FormItem>
    </Modal>
  </MdmPage>
</template>
