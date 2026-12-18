<script lang="ts" setup>
import type { PlmPayload } from '#/mdm/types';

import { computed } from 'vue';
import { useRouter } from 'vue-router';

import { Button, message, Table, Tag } from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const router = useRouter();
const { onPage, pager, resetPage } = usePager();

const columns = [
  { key: 'sourceText', label: '来源' },
  { key: 'objectText', label: '对象' },
  { key: 'name', label: '名称' },
  { key: 'plmCode', label: '来源编码' },
  { key: 'statusText', label: '同步状态' },
  { key: 'retryCount', label: '重试次数' },
  { key: 'failReason', label: '失败原因' },
  { key: 'ticketId', label: 'IT工单' },
];

function statusText(row: PlmPayload) {
  if (row.status === 'intaken') {
    return '成功';
  }
  if (row.status === 'rejected') {
    return '失败';
  }
  return '处理中';
}

function statusColor(status: PlmPayload['status']) {
  if (status === 'intaken') {
    return 'green';
  }
  if (status === 'rejected') {
    return 'red';
  }
  return 'blue';
}

const rows = computed(() =>
  store.db.payloads.map((item) => {
    const ticket = store.db.workOrders.find(
      (order) => order.kind === 'it' && order.sourceKey === item.id,
    );
    return {
      failReason:
        item.failReason || (item.status === 'rejected' ? '未写入' : ''),
      id: item.id,
      name: item.name,
      objectText: item.objectKind === 'material' ? '物料' : '商品',
      plmCode: item.plmCode,
      retryCount: item.retryCount ?? 0,
      sourceText: item.sourceSystem === 'SRM' ? 'SRM' : 'PLM',
      status: item.status,
      statusText: statusText(item),
      ticketId: ticket?.id ?? '',
    };
  }),
);

function intake(id: string) {
  const result = store.intakePlm(id);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function retry(id: string) {
  const result = store.retryInbound(id);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.warning(result.message);
}

function openTicket(id: string) {
  router.push({ path: '/mdm/ticket/list', query: { id } });
}
</script>

<template>
  <MdmPage title="数据接收">
    <MdmQuery :columns="columns" :reset-page="resetPage" :rows="rows">
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="id"
          @change="onPage"
        >
          <Table.Column data-index="sourceText" title="来源" width="90" />
          <Table.Column data-index="objectText" title="对象" width="80" />
          <Table.Column data-index="plmCode" title="来源编码" width="160" />
          <Table.Column data-index="name" title="名称" />
          <Table.Column title="同步状态" width="110">
            <template #default="{ record }">
              <Tag :color="statusColor(record.status)">
                {{ record.statusText }}
              </Tag>
            </template>
          </Table.Column>
          <Table.Column data-index="retryCount" title="重试" width="70" />
          <Table.Column data-index="failReason" title="失败原因" />
          <Table.Column title="IT工单" width="110">
            <template #default="{ record }">
              <Button
                v-if="record.ticketId"
                type="link"
                @click="openTicket(record.ticketId)"
              >
                {{ record.ticketId }}
              </Button>
            </template>
          </Table.Column>
          <Table.Column title="操作" width="90">
            <template #default="{ record }">
              <Button
                v-if="record.status === 'pending'"
                type="link"
                @click="intake(record.id)"
              >
                接收
              </Button>
              <Button
                v-if="record.status === 'rejected'"
                type="link"
                @click="retry(record.id)"
              >
                重试
              </Button>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>
  </MdmPage>
</template>
