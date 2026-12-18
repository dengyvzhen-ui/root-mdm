<script lang="ts" setup>
import { computed } from 'vue';

import { Table } from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const { onPage, pager, resetPage } = usePager();

const columns = [
  { key: 'name', label: '字段' },
  { key: 'source', label: '源头' },
  { key: 'editable', label: '中心可编辑' },
  { key: 'note', label: '说明' },
];

const rows = computed(() => {
  const picked: Array<{
    editable: string;
    name: string;
    note: string;
    source: string;
  }> = [];
  for (const item of store.db.fieldDefs) {
    if (item.kind !== 'element') {
      continue;
    }
    if (item.plm) {
      picked.push({
        editable: '否',
        name: item.name,
        note: '同步字段',
        source: 'PLM',
      });
    } else if (item.flex1 === '供货信息') {
      picked.push({
        editable: '是',
        name: item.name,
        note: '供货信息',
        source: '供货',
      });
    } else if (item.required) {
      picked.push({
        editable: '是',
        name: item.name,
        note: '必填',
        source: '中心',
      });
    }
    if (picked.length >= 12) {
      break;
    }
  }
  return picked.map((item, index) => ({ ...item, id: String(index) }));
});
</script>

<template>
  <MdmPage title="配置合理性">
    <MdmQuery :columns="columns" :reset-page="resetPage" :rows="rows">
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="id"
          @change="onPage"
        >
          <Table.Column data-index="name" title="字段" />
          <Table.Column data-index="source" title="源头" width="120" />
          <Table.Column data-index="editable" title="中心可编辑" width="140" />
          <Table.Column data-index="note" title="说明" width="140" />
        </Table>
      </template>
    </MdmQuery>
  </MdmPage>
</template>
