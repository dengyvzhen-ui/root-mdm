<script lang="ts" setup>
import { computed, ref } from 'vue';

import { Button, Input, message, Select, Table, Tag } from 'ant-design-vue';

import { GOVERNANCE_META } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import SkuViewDrawer from '../components/SkuViewDrawer.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const { onPage, pager, resetPage } = usePager();
const sourceCode = ref<string | undefined>(undefined);
const newCode = ref('');
const newName = ref('');
const detailOpen = ref(false);
const detailCode = ref('');

const options = computed(() =>
  store.db.productSkus
    .filter((item) => item.authoritative)
    .map((item) => ({ label: `${item.code} ${item.name}`, value: item.code })),
);

const derived = computed(() =>
  store.db.productSkus
    .filter((item) => item.derivedFrom)
    .map((item) => ({
      code: item.code,
      derivedFrom: item.derivedFrom,
      governance: GOVERNANCE_META[item.governance]?.label ?? item.governance,
      governanceColor: GOVERNANCE_META[item.governance]?.color ?? 'default',
      name: item.name,
    })),
);

const queryColumns = [
  { key: 'code', label: 'SKU' },
  { key: 'name', label: '名称' },
  { key: 'derivedFrom', label: '来源' },
  { key: 'governance', label: '状态' },
];

function submit() {
  if (!sourceCode.value) {
    message.error('请选择来源 SKU');
    return;
  }
  const result = store.derive(sourceCode.value, newCode.value, newName.value);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
  newCode.value = '';
  newName.value = '';
}

function showDetail(code: string) {
  detailCode.value = code;
  detailOpen.value = true;
}
</script>

<template>
  <MdmPage title="衍生 SKU">
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <Select
        v-model:value="sourceCode"
        allow-clear
        :options="options"
        placeholder="来源 SKU"
        show-search
        option-filter-prop="label"
        style="width: 320px"
      />
      <Input
        v-model:value="newCode"
        placeholder="新编码"
        style="width: 200px"
      />
      <Input
        v-model:value="newName"
        placeholder="新名称"
        style="width: 240px"
      />
      <Button type="primary" @click="submit">提交</Button>
    </div>
    <MdmQuery :columns="queryColumns" :reset-page="resetPage" :rows="derived">
      <template #default="{ rows }">
        <Table
          :data-source="rows"
          :pagination="pager"
          row-key="code"
          @change="onPage"
        >
          <Table.Column data-index="code" title="SKU" width="180" />
          <Table.Column data-index="name" title="名称" />
          <Table.Column data-index="derivedFrom" title="来源" width="180" />
          <Table.Column title="状态" width="100">
            <template #default="{ record }">
              <Tag :color="record.governanceColor">{{ record.governance }}</Tag>
            </template>
          </Table.Column>
          <Table.Column title="操作" width="90">
            <template #default="{ record }">
              <Button type="link" @click="showDetail(record.code)">详情</Button>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>
    <SkuViewDrawer v-model:open="detailOpen" :code="detailCode" />
  </MdmPage>
</template>
