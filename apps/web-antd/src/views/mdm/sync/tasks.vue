<script lang="ts" setup>
import type { DistTask } from '#/mdm/types';

import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import {
  Button,
  FormItem,
  Input,
  message,
  Modal,
  RadioGroup,
  Space,
  Table,
  Tag,
} from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const route = useRoute();
const router = useRouter();
const store = useMdmStore();
const open = ref(false);
const taskId = ref('');
const result = ref<'mismatch' | 'success'>('success');
const note = ref('下游已按该版本处理');
const system = ref('');

const receiptMode = computed(() => route.name === 'MdmReceipt');
const rows = computed(() =>
  store.db.tasks.filter(
    (item) => !system.value || item.targetSystem === system.value,
  ),
);

function show(record: DistTask) {
  taskId.value = record.id;
  result.value = 'success';
  note.value = '下游已按该版本处理';
  open.value = true;
}

function submit() {
  const response = store.postReceipt(taskId.value, result.value, note.value);
  if (!response.ok) {
    message.error(response.message);
    return Promise.reject(new Error(response.message));
  }
  open.value = false;
  message.success(response.message);
}
</script>

<template>
  <MdmPage
    :description="
      receiptMode
        ? '回执按产品 SKU、版本和幂等键核销。不一致转入差异补录工单。必填未完成或工单未闭环时拦截下发。'
        : '销售域及其他非交付领域按产品 SKU 取数。交付履约域按供货关系映射供应链 SKU，并按营销需求关联 MSKU。'
    "
    :title="receiptMode ? '回执核销' : '分发任务'"
  >
    <Space class="mb-3">
      <RadioGroup
        v-model:value="system"
        :options="[
          { label: '全部', value: '' },
          { label: 'WMS', value: 'WMS' },
          { label: '电商中台', value: '电商中台' },
          { label: '关务', value: '关务' },
        ]"
      />
    </Space>
    <Table
      :data-source="rows"
      :pagination="{ pageSize: 8 }"
      row-key="id"
      :scroll="{ x: 1100 }"
    >
      <Table.Column data-index="id" title="任务" width="120" />
      <Table.Column data-index="masterCode" title="主码" width="150" />
      <Table.Column data-index="version" title="版本" width="70" />
      <Table.Column data-index="targetSystem" title="下游" width="110" />
      <Table.Column data-index="idempotencyKey" title="幂等键" />
      <Table.Column title="回执" width="100">
        <template #default="{ record }">
          <Tag
            :color="
              record.status === 'success'
                ? 'green'
                : record.status === 'mismatch'
                  ? 'red'
                  : 'gold'
            "
          >
            {{
              record.status === 'success'
                ? '一致'
                : record.status === 'mismatch'
                  ? '不一致'
                  : '待回执'
            }}
          </Tag>
        </template>
      </Table.Column>
      <Table.Column data-index="receiptNote" title="说明" width="180" />
      <Table.Column title="操作" width="140">
        <template #default="{ record }">
          <Button
            :disabled="record.status !== 'pending'"
            type="link"
            @click="show(record)"
          >
            登记回执
          </Button>
          <Button
            v-if="record.diffWorkOrderId"
            type="link"
            @click="
              router.push({
                path: '/mdm/ticket/list',
                query: { id: record.diffWorkOrderId },
              })
            "
          >
            差异单
          </Button>
        </template>
      </Table.Column>
    </Table>
    <Modal v-model:open="open" title="登记回执" @ok="submit">
      <FormItem label="结果">
        <RadioGroup
          v-model:value="result"
          :options="[
            { label: '一致并核销', value: 'success' },
            { label: '不一致，转差异工单', value: 'mismatch' },
          ]"
        />
      </FormItem>
      <FormItem label="说明">
        <Input.TextArea v-model:value="note" :rows="3" />
      </FormItem>
    </Modal>
  </MdmPage>
</template>
