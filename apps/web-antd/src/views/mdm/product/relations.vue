<script lang="ts" setup>
import { computed, reactive, ref } from 'vue';

import {
  Button,
  Card,
  FormItem,
  Input,
  InputNumber,
  message,
  Modal,
  Select,
  Table,
} from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const open = ref(false);
const form = reactive({
  comboSkuCode: '',
  kind: 'package' as 'combo' | 'package' | 'substitute',
  level: '销售包装',
  partSkuCode: '',
  productSkuCode: 'PSKU-PUMP-WH',
  qty: 1,
  reason: '',
  spec: '彩盒 1 台',
  substituteCode: 'PSKU-PUMP-PK',
});

const skuOptions = computed(() =>
  store.db.productSkus
    .filter((item) => item.governance !== 'rejected')
    .map((item) => ({ label: `${item.code} ${item.name}`, value: item.code })),
);

function submit() {
  const result = store.requestRelation({ ...form });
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
    description="供货、包装、替代、组合都用关联表承载。多对多不写进分隔串或 JSON。新增关系走审批。"
    title="包装、替代与组合"
  >
    <Button class="mb-3" type="primary" @click="open = true">新增关系</Button>
    <div class="grid gap-4">
      <Card title="包装">
        <Table
          :data-source="store.db.packages"
          :pagination="false"
          row-key="id"
          size="small"
        >
          <Table.Column data-index="productSkuCode" title="产品 SKU" />
          <Table.Column data-index="level" title="层级" />
          <Table.Column data-index="spec" title="规格" />
          <Table.Column data-index="inheritedFrom" title="继承自" />
        </Table>
      </Card>
      <Card title="替代">
        <Table
          :data-source="store.db.substitutes"
          :pagination="false"
          row-key="id"
          size="small"
        >
          <Table.Column data-index="productSkuCode" title="产品 SKU" />
          <Table.Column data-index="substituteCode" title="替代 SKU" />
          <Table.Column data-index="reason" title="原因" />
        </Table>
      </Card>
      <Card title="组合">
        <Table
          :data-source="store.db.combos"
          :pagination="false"
          row-key="id"
          size="small"
        >
          <Table.Column data-index="comboSkuCode" title="组合 SKU" />
          <Table.Column data-index="partSkuCode" title="组件" />
          <Table.Column data-index="qty" title="数量" />
        </Table>
      </Card>
    </div>
    <Modal v-model:open="open" title="新增关系" @ok="submit">
      <FormItem label="关系类型">
        <Select
          v-model:value="form.kind"
          :options="[
            { label: '包装', value: 'package' },
            { label: '替代', value: 'substitute' },
            { label: '组合', value: 'combo' },
          ]"
        />
      </FormItem>
      <FormItem label="产品 SKU">
        <Select v-model:value="form.productSkuCode" :options="skuOptions" />
      </FormItem>
      <template v-if="form.kind === 'package'">
        <FormItem label="层级"><Input v-model:value="form.level" /></FormItem>
        <FormItem label="规格"><Input v-model:value="form.spec" /></FormItem>
      </template>
      <template v-else-if="form.kind === 'substitute'">
        <FormItem label="替代 SKU">
          <Select v-model:value="form.substituteCode" :options="skuOptions" />
        </FormItem>
        <FormItem label="原因"><Input v-model:value="form.reason" /></FormItem>
      </template>
      <template v-else>
        <FormItem label="组合编码">
          <Input v-model:value="form.comboSkuCode" />
        </FormItem>
        <FormItem label="组件 SKU">
          <Select v-model:value="form.partSkuCode" :options="skuOptions" />
        </FormItem>
        <FormItem label="数量">
          <InputNumber v-model:value="form.qty" :min="1" />
        </FormItem>
      </template>
    </Modal>
  </MdmPage>
</template>
