<script lang="ts" setup>
import type { EchartsUIType } from '@vben/plugins/echarts';

import type { ProductSku } from '#/mdm/types';

import { computed, onMounted, ref, watch } from 'vue';

import { EchartsUI, useEcharts } from '@vben/plugins/echarts';

import { Card, Col, Row, Select, Table, Tag } from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const text = '#d7d7d7';
const typeRef = ref<EchartsUIType>();
const reasonRef = ref<EchartsUIType>();
const { renderEcharts: renderType } = useEcharts(typeRef);
const { renderEcharts: renderReason } = useEcharts(reasonRef);
const typeFilter = ref('');
const panel = ref('count');
const { onPage, pager, resetPage } = usePager();

function typeName(sku: ProductSku) {
  const path = Array.isArray(sku.categoryPath) ? sku.categoryPath : [];
  const code = path.at(-1) ?? sku.skuTypeCode ?? '';
  if (!code) {
    return '未分类';
  }
  return (
    store.db.skuCategories.find((item) => item.code === code)?.name ?? code
  );
}

function missingLabels(sku: ProductSku) {
  const labels: string[] = [];
  for (const pane of store.skuPanes(sku.code)) {
    for (const field of pane.fields) {
      if (!field.required || field.auto) {
        continue;
      }
      const value = sku.profile?.[field.key] ?? '';
      if (!value.trim()) {
        labels.push(field.label);
      }
    }
  }
  return labels;
}

const skus = computed(() =>
  store.db.productSkus.filter((item) => {
    if (item.governance === 'rejected') {
      return false;
    }
    if (!typeFilter.value) {
      return true;
    }
    return typeName(item) === typeFilter.value;
  }),
);

const typeOptions = computed(() => {
  const names = new Set<string>();
  for (const sku of store.db.productSkus) {
    if (sku.governance !== 'rejected') {
      names.add(typeName(sku));
    }
  }
  return [...names].toSorted().map((item) => ({ label: item, value: item }));
});

const typeCount = computed(() => {
  const map = new Map<string, number>();
  for (const sku of skus.value) {
    const name = typeName(sku);
    map.set(name, (map.get(name) ?? 0) + 1);
  }
  return [...map.entries()].map(([name, value]) => ({ name, value }));
});

const incomplete = computed(() =>
  skus.value
    .map((sku) => ({ missing: missingLabels(sku), sku }))
    .filter((item) => item.missing.length > 0),
);

const openTickets = computed(() =>
  store.db.workOrders.filter(
    (item) => item.status === 'open' || item.status === 'escalated',
  ),
);

const overdue = computed(() =>
  store.db.workOrders.filter((item) => store.orderOverdue(item)),
);

const reasonCount = computed(() => {
  const map = new Map<string, number>();
  for (const order of overdue.value) {
    const name = (order.overdueReason ?? '').trim() || '未填写';
    map.set(name, (map.get(name) ?? 0) + 1);
  }
  return [...map.entries()].map(([name, value]) => ({ name, value }));
});

const aiRows = computed(() =>
  store.db.suggestions.filter((item) => item.status === 'pending'),
);

const detailRows = computed(() => {
  if (panel.value === 'complete') {
    return incomplete.value.map((item) => ({
      code: item.sku.code,
      detail: item.missing.join('、'),
      name: item.sku.name,
    }));
  }
  if (panel.value === 'open') {
    return openTickets.value.map((item) => ({
      code: item.id,
      detail: item.targetCode,
      name: item.title,
    }));
  }
  if (panel.value === 'overdue') {
    return overdue.value.map((item) => ({
      code: item.id,
      detail: item.overdueReason || '未填写',
      name: item.title,
    }));
  }
  if (panel.value === 'reason') {
    return overdue.value.map((item) => ({
      code: item.id,
      detail: item.targetCode,
      name: item.overdueReason || '未填写',
    }));
  }
  if (panel.value === 'ai') {
    return aiRows.value.map((item) => ({
      code: item.targetCode,
      detail: item.advice || item.detail,
      name: item.title,
    }));
  }
  return skus.value.map((item) => ({
    code: item.code,
    detail: typeName(item),
    name: item.name,
  }));
});

const detailColumns = [
  { key: 'code', label: '编码' },
  { key: 'name', label: '名称' },
  { key: 'detail', label: '明细' },
];

function paint() {
  renderType({
    series: [
      {
        data: typeCount.value,
        radius: ['42%', '68%'],
        type: 'pie',
      },
    ],
    tooltip: { trigger: 'item' },
    legend: { bottom: 0, textStyle: { color: text } },
  });
  renderReason({
    series: [
      {
        data: reasonCount.value,
        radius: ['42%', '68%'],
        type: 'pie',
      },
    ],
    tooltip: { trigger: 'item' },
    legend: { bottom: 0, textStyle: { color: text } },
  });
}

onMounted(paint);
watch(
  () =>
    `${skus.value.length}:${incomplete.value.length}:${overdue.value.length}:${aiRows.value.length}:${typeFilter.value}`,
  paint,
);

const cards = computed(() => [
  { key: 'count', label: '建码量', value: skus.value.length },
  {
    key: 'complete',
    label: '字段不完整',
    value: incomplete.value.length,
  },
  { key: 'open', label: '未补录', value: openTickets.value.length },
  { key: 'overdue', label: '已超期', value: overdue.value.length },
  { key: 'ai', label: 'AI 建议待处理', value: aiRows.value.length },
]);
</script>

<template>
  <MdmPage title="商品看板">
    <div class="mb-3">
      <Select
        v-model:value="typeFilter"
        allow-clear
        :options="typeOptions"
        placeholder="类型"
        style="width: 220px"
      />
    </div>
    <Row :gutter="[12, 12]">
      <Col v-for="card in cards" :key="card.key" :lg="4" :sm="12" :xs="24">
        <Card class="cursor-pointer" size="small" @click="panel = card.key">
          <div class="text-xs opacity-70">{{ card.label }}</div>
          <div class="text-2xl font-medium">{{ card.value }}</div>
        </Card>
      </Col>
    </Row>
    <Row class="mt-4" :gutter="[12, 12]">
      <Col :lg="12" :xs="24">
        <Card size="small" title="建码量按类型">
          <EchartsUI ref="typeRef" height="280px" />
        </Card>
      </Col>
      <Col :lg="12" :xs="24">
        <Card size="small" title="超期原因">
          <EchartsUI ref="reasonRef" height="280px" />
        </Card>
      </Col>
    </Row>
    <Card class="mt-4" size="small" title="明细">
      <MdmQuery
        :columns="detailColumns"
        :reset-page="resetPage"
        :rows="detailRows"
      >
        <template #default="{ rows }">
          <Table
            :data-source="rows"
            :pagination="pager"
            row-key="code"
            @change="onPage"
          >
            <Table.Column data-index="code" title="编码" width="180" />
            <Table.Column data-index="name" title="名称" />
            <Table.Column data-index="detail" title="明细" />
            <Table.Column v-if="panel === 'ai'" title="状态" width="100">
              <template #default>
                <Tag color="gold">待处理</Tag>
              </template>
            </Table.Column>
          </Table>
        </template>
      </MdmQuery>
    </Card>
  </MdmPage>
</template>
