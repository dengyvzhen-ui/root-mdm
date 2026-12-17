<script lang="ts" setup>
import { computed, ref } from 'vue';

import { Input, Table } from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const keyword = ref('');
const rows = computed(() =>
  store.db.logs.filter((item) => {
    const text =
      `${item.action}${item.actor}${item.objectCode}${item.detail}`.toLowerCase();
    return text.includes(keyword.value.trim().toLowerCase());
  }),
);
</script>

<template>
  <MdmPage
    description="主档变更、审批、分发回执、工单处理和 AI 建议都留在这里，能回到操作人和对象。"
    title="操作留痕"
  >
    <Input
      v-model:value="keyword"
      allow-clear
      class="mb-3"
      placeholder="搜索动作、人员、对象"
      style="width: 280px"
    />
    <Table :data-source="rows" :pagination="{ pageSize: 10 }" row-key="id">
      <Table.Column title="时间" width="170">
        <template #default="{ record }">{{ store.fmt(record.at) }}</template>
      </Table.Column>
      <Table.Column data-index="actor" title="操作人" width="160" />
      <Table.Column data-index="action" title="动作" width="140" />
      <Table.Column data-index="objectType" title="对象类型" width="120" />
      <Table.Column data-index="objectCode" title="对象" width="160" />
      <Table.Column data-index="detail" title="详情" />
    </Table>
  </MdmPage>
</template>
