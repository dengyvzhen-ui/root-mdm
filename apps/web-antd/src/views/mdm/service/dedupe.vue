<script lang="ts" setup>
import { computed } from 'vue';

import { Button, message, Table, Tag } from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const { onPage, pager, resetPage } = usePager();

const columns = [
  { key: 'targetCode', label: '对象' },
  { key: 'title', label: '建议' },
  { key: 'detail', label: '依据' },
  { key: 'statusText', label: '状态' },
];

function statusText(status: string) {
  if (status === 'accepted') {
    return '已转入变更';
  }
  if (status === 'rejected') {
    return '已驳回';
  }
  return '待处理';
}

const rows = computed(() =>
  store.db.suggestions
    .filter((item) => item.type === 'dedupe')
    .map((item) => ({
      detail: item.detail,
      id: item.id,
      status: item.status,
      statusText: statusText(item.status),
      targetCode: item.targetCode,
      title: item.title,
    })),
);

function scan() {
  const added = store.scanSuggestions();
  message.success(added > 0 ? `新生成 ${added} 条建议` : '没有新的建议');
}

function accept(id: string) {
  const result = store.acceptSuggestion(id);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function reject(id: string) {
  const result = store.rejectSuggestion(id, '不采纳');
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}
</script>

<template>
  <MdmPage title="智能查重">
    <Button class="mb-3" @click="scan">扫描</Button>
    <MdmQuery :columns="columns" :reset-page="resetPage" :rows="rows">
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="id"
          @change="onPage"
        >
          <Table.Column data-index="targetCode" title="对象" width="220" />
          <Table.Column data-index="title" title="建议" width="220" />
          <Table.Column data-index="detail" title="依据" />
          <Table.Column title="状态" width="120">
            <template #default="{ record }">
              <Tag>{{ record.statusText }}</Tag>
            </template>
          </Table.Column>
          <Table.Column title="操作" width="160">
            <template #default="{ record }">
              <template v-if="record.status === 'pending'">
                <Button type="link" @click="accept(record.id)">确认</Button>
                <Button type="link" @click="reject(record.id)">不采纳</Button>
              </template>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>
  </MdmPage>
</template>
