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
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const packagePage = usePager();
const substitutePage = usePager();
const comboPage = usePager();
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

const kindOptions = computed(() => store.enumOptions('relationKind'));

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
  <MdmPage title="包装、替代与组合">
    <Button class="mb-3" type="primary" @click="open = true">新增关系</Button>
    <div class="grid gap-4">
      <Card title="包装">
        <MdmQuery
          :columns="[
            { key: 'productSkuCode', label: '产品 SKU' },
            { key: 'level', label: '层级' },
            { key: 'spec', label: '规格' },
            { key: 'inheritedFrom', label: '继承自' },
          ]"
          :reset-page="packagePage.resetPage"
          :rows="store.db.packages"
        >
          <template #default="{ rows: shown }">
            <Table
              :data-source="shown"
              :pagination="packagePage.pager"
              row-key="id"
              size="small"
              @change="packagePage.onPage"
            >
              <Table.Column data-index="productSkuCode" title="产品 SKU" />
              <Table.Column data-index="level" title="层级" />
              <Table.Column data-index="spec" title="规格" />
              <Table.Column data-index="inheritedFrom" title="继承自" />
            </Table>
          </template>
        </MdmQuery>
      </Card>
      <Card title="替代">
        <MdmQuery
          :columns="[
            { key: 'productSkuCode', label: '产品 SKU' },
            { key: 'substituteCode', label: '替代 SKU' },
            { key: 'reason', label: '原因' },
          ]"
          :reset-page="substitutePage.resetPage"
          :rows="store.db.substitutes"
        >
          <template #default="{ rows: shown }">
            <Table
              :data-source="shown"
              :pagination="substitutePage.pager"
              row-key="id"
              size="small"
              @change="substitutePage.onPage"
            >
              <Table.Column data-index="productSkuCode" title="产品 SKU" />
              <Table.Column data-index="substituteCode" title="替代 SKU" />
              <Table.Column data-index="reason" title="原因" />
            </Table>
          </template>
        </MdmQuery>
      </Card>
      <Card title="组合">
        <MdmQuery
          :columns="[
            { key: 'comboSkuCode', label: '组合 SKU' },
            { key: 'partSkuCode', label: '组件' },
            { key: 'qty', label: '数量' },
          ]"
          :reset-page="comboPage.resetPage"
          :rows="store.db.combos"
        >
          <template #default="{ rows: shown }">
            <Table
              :data-source="shown"
              :pagination="comboPage.pager"
              row-key="id"
              size="small"
              @change="comboPage.onPage"
            >
              <Table.Column data-index="comboSkuCode" title="组合 SKU" />
              <Table.Column data-index="partSkuCode" title="组件" />
              <Table.Column data-index="qty" title="数量" />
            </Table>
          </template>
        </MdmQuery>
      </Card>
    </div>
    <Modal v-model:open="open" title="新增关系" @ok="submit">
      <FormItem label="关系类型">
        <Select v-model:value="form.kind" :options="kindOptions" />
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
