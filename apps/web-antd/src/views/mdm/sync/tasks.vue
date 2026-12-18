<script lang="ts" setup>
import type { DistTask } from '#/mdm/types';

import { computed, ref } from 'vue';

import { Button, Input, message, Modal, Table, Tag } from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const { onPage, pager, resetPage } = usePager();
const open = ref(false);
const taskId = ref('');
const note = ref('');
const failed = ref(false);

function statusText(status: DistTask['status']) {
  if (status === 'success') {
    return '成功';
  }
  if (status === 'mismatch') {
    return '失败';
  }
  return '处理中';
}

const rows = computed(() =>
  store.db.tasks.map((item) => ({
    id: item.id,
    masterCode: item.masterCode,
    reason: item.receiptNote,
    status: item.status,
    statusText: statusText(item.status),
    targetSystem: item.targetSystem,
  })),
);

const columns = [
  { key: 'id', label: '任务' },
  { key: 'masterCode', label: '对象' },
  { key: 'targetSystem', label: '目标' },
  { key: 'statusText', label: '同步状态' },
  { key: 'reason', label: '原因' },
];

function show(id: string, asFail: boolean) {
  taskId.value = id;
  failed.value = asFail;
  note.value = asFail ? '下游未按该版本处理' : '下游已按该版本处理';
  open.value = true;
}

function submit() {
  const result = store.postReceipt(
    taskId.value,
    failed.value ? 'mismatch' : 'success',
    note.value,
  );
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  open.value = false;
  message.success(result.message);
}
</script>

<template>
  <MdmPage title="数据分发">
    <MdmQuery :columns="columns" :reset-page="resetPage" :rows="rows">
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="id"
          @change="onPage"
        >
          <Table.Column data-index="id" title="任务" width="120" />
          <Table.Column data-index="masterCode" title="对象" width="160" />
          <Table.Column data-index="targetSystem" title="目标" width="120" />
          <Table.Column title="同步状态" width="110">
            <template #default="{ record }">
              <Tag :color="record.statusText === '成功' ? 'green' : 'red'">
                {{ record.statusText }}
              </Tag>
            </template>
          </Table.Column>
          <Table.Column data-index="reason" title="原因" />
          <Table.Column title="操作" width="150">
            <template #default="{ record }">
              <template v-if="record.status === 'pending'">
                <Button type="link" @click="show(record.id, false)">
                  成功
                </Button>
                <Button type="link" @click="show(record.id, true)">失败</Button>
              </template>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>
    <Modal v-model:open="open" title="登记结果" @ok="submit">
      <Input v-model:value="note" />
    </Modal>
  </MdmPage>
</template>
