<script lang="ts" setup>
import { computed } from 'vue';

import { Table } from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const { onPage, pager, resetPage } = usePager(10);
const rows = computed(() =>
  (Array.isArray(store.db.logs) ? store.db.logs : []).map((item) => ({
    action: item.action,
    actor: item.actor,
    atText: store.fmt(item.at),
    detail: item.detail,
    id: item.id,
    objectCode: item.objectCode,
    objectType: item.objectType,
  })),
);

const queryColumns = [
  { key: 'atText', label: '时间' },
  { key: 'actor', label: '操作人' },
  { key: 'action', label: '动作' },
  { key: 'objectType', label: '对象类型' },
  { key: 'objectCode', label: '对象' },
  { key: 'detail', label: '详情' },
];
</script>

<template>
  <MdmPage title="操作留痕">
    <MdmQuery :columns="queryColumns" :reset-page="resetPage" :rows="rows">
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="id"
          @change="onPage"
        >
          <Table.Column data-index="atText" title="时间" width="170" />
          <Table.Column data-index="actor" title="操作人" width="160" />
          <Table.Column data-index="action" title="动作" width="140" />
          <Table.Column data-index="objectType" title="对象类型" width="120" />
          <Table.Column data-index="objectCode" title="对象" width="160" />
          <Table.Column data-index="detail" title="详情" />
        </Table>
      </template>
    </MdmQuery>
  </MdmPage>
</template>
