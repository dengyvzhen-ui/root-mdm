<script lang="ts" setup>
import { computed } from 'vue';

import { Table } from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();

const rows = computed(() =>
  [...store.db.skuCategories].toSorted(
    (a, b) => a.level - b.level || a.name.localeCompare(b.name, 'zh'),
  ),
);

function names(codes: string[]) {
  if (codes.length === 0) {
    return '—';
  }
  return codes
    .map(
      (code) =>
        store.db.skuCategories.find((item) => item.code === code)?.name ?? code,
    )
    .join('、');
}

function parentsOf(code: string, level: number) {
  return store.db.skuCategories
    .filter(
      (item) => item.level === level - 1 && item.childCodes.includes(code),
    )
    .map((item) => item.code);
}

function levelText(level: number) {
  return ['', '一级类型', '二级类型', '三级类型'][level] ?? '';
}
</script>

<template>
  <MdmPage title="类型列表">
    <Table :data-source="rows" :pagination="false" row-key="code">
      <Table.Column data-index="code" title="编码" width="120" />
      <Table.Column data-index="name" title="名称" width="160" />
      <Table.Column title="等级" width="120">
        <template #default="{ record }">
          {{ levelText(record.level) }}
        </template>
      </Table.Column>
      <Table.Column title="所属上级" width="220">
        <template #default="{ record }">
          {{ names(parentsOf(record.code, record.level)) }}
        </template>
      </Table.Column>
      <Table.Column title="下级类型">
        <template #default="{ record }">
          {{ names(record.childCodes) }}
        </template>
      </Table.Column>
    </Table>
  </MdmPage>
</template>
