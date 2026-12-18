<script lang="ts" setup>
import type { ChangeOrder } from '#/mdm/types';

import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import {
  Button,
  Descriptions,
  DescriptionsItem,
  Drawer,
  Input,
  message,
  Select,
  Space,
  Table,
  Tag,
  Timeline,
  TimelineItem,
} from 'ant-design-vue';

import { ACTORS, DOMAIN_LABEL } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const route = useRoute();
const store = useMdmStore();
const { onPage, pager, resetPage } = usePager();
const open = ref(false);
const currentId = ref('');
const remark = ref('');
const rejectNode = ref<string | undefined>(undefined);
const signId = ref<string | undefined>(undefined);
const ccId = ref<string | undefined>(undefined);

const mine = computed(() => route.name === 'MdmInbox');
const current = computed(() =>
  store.db.changeOrders.find((item) => item.id === currentId.value),
);

const personOptions = ACTORS.map((item) => ({
  label: `${item.name} · ${item.role}`,
  value: item.id,
}));

function orderText(status: string) {
  if (status === 'approved') {
    return '已通过';
  }
  if (status === 'rejected') {
    return '已驳回';
  }
  return '审批中';
}

function orderColor(status: string) {
  if (status === 'approved') {
    return 'green';
  }
  if (status === 'rejected') {
    return 'red';
  }
  return 'blue';
}

function nodeColor(status: string) {
  if (status === 'approved') {
    return 'green';
  }
  if (status === 'rejected') {
    return 'red';
  }
  if (status === 'pending') {
    return 'blue';
  }
  return 'gray';
}

function nodeText(status: string) {
  if (status === 'approved') {
    return '已通过';
  }
  if (status === 'rejected') {
    return '已驳回';
  }
  if (status === 'pending') {
    return '待审';
  }
  return '未到';
}

const rows = computed(() =>
  store.db.changeOrders
    .filter((order) => {
      if (mine.value) {
        return order.nodes.some((node) => store.pendingForMe(node));
      }
      return true;
    })
    .map((order) => ({
      createdBy: order.createdBy,
      id: order.id,
      status: order.status,
      statusText: orderText(order.status),
      targetCode: order.targetCode,
      title: order.title,
    })),
);

const queryColumns = [
  { key: 'id', label: '单号' },
  { key: 'title', label: '标题' },
  { key: 'targetCode', label: '对象' },
  { key: 'createdBy', label: '提交人' },
  { key: 'statusText', label: '状态' },
];

const canAct = computed(() =>
  Boolean(current.value?.nodes.some((node) => store.pendingForMe(node))),
);

const rejectOptions = computed(() => {
  const order = current.value;
  if (!order) {
    return [];
  }
  const node = order.nodes.find((item) => store.pendingForMe(item));
  if (!node) {
    return [];
  }
  return order.nodes
    .filter(
      (item) =>
        item.group < node.group ||
        (item.group === node.group && item.id !== node.id),
    )
    .map((item) => ({
      label: `第${item.group}层 ${item.roleName}`,
      value: item.id,
    }));
});

function show(record: ChangeOrder) {
  currentId.value = record.id;
  remark.value = '';
  rejectNode.value = undefined;
  signId.value = undefined;
  ccId.value = undefined;
  open.value = true;
}

function openId(id: string) {
  const record = store.db.changeOrders.find((item) => item.id === id);
  if (record) {
    show(record);
  }
}

function approve() {
  const result = store.approveChange(currentId.value, remark.value);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
  remark.value = '';
}

function reject() {
  const result = store.rejectChange(currentId.value, remark.value || '驳回');
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function rejectTo() {
  if (!rejectNode.value) {
    message.error('请选择驳回节点');
    return;
  }
  const result = store.rejectToNode(
    currentId.value,
    rejectNode.value,
    remark.value || '指定驳回',
  );
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function sign() {
  if (!signId.value) {
    message.error('请选择加签人');
    return;
  }
  const result = store.addSign(currentId.value, signId.value);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function cc() {
  if (!ccId.value) {
    message.error('请选择抄送人');
    return;
  }
  const result = store.ccChange(currentId.value, ccId.value);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

watch(
  () => route.name,
  () => {
    open.value = false;
  },
);

watch(
  () => route.query.id,
  (id) => {
    if (!id) {
      return;
    }
    openId(String(id));
  },
  { immediate: true },
);
</script>

<template>
  <MdmPage :title="mine ? '我的审批' : '变更单'">
    <MdmQuery :columns="queryColumns" :reset-page="resetPage" :rows="rows">
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="id"
          @change="onPage"
        >
          <Table.Column data-index="id" title="单号" width="110" />
          <Table.Column data-index="title" title="标题" />
          <Table.Column data-index="targetCode" title="对象" width="160" />
          <Table.Column data-index="createdBy" title="提交人" width="150" />
          <Table.Column title="状态" width="100">
            <template #default="{ record }">
              <Tag :color="orderColor(record.status)">
                {{ record.statusText }}
              </Tag>
            </template>
          </Table.Column>
          <Table.Column title="操作" width="90">
            <template #default="{ record }">
              <Button type="link" @click="openId(record.id)">处理</Button>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>

    <Drawer v-model:open="open" :title="current?.title" width="720">
      <template v-if="current">
        <Descriptions :column="1" size="small">
          <DescriptionsItem label="单号">{{ current.id }}</DescriptionsItem>
          <DescriptionsItem label="说明">
            {{ current.summary }}
          </DescriptionsItem>
          <DescriptionsItem label="对象">
            {{ current.targetCode }}
          </DescriptionsItem>
        </Descriptions>
        <Timeline class="mt-4">
          <TimelineItem
            v-for="node in current.nodes"
            :key="node.id"
            :color="nodeColor(node.status)"
          >
            第 {{ node.group }} 层 ·
            {{
              node.assignMode === 'person' ? '人员' : DOMAIN_LABEL[node.domain]
            }}
            ·
            {{
              ACTORS.find((item) => item.id === node.actorId)?.name ||
              node.roleName
            }}
            · {{ node.mode === 'countersign' ? '会签' : '审批' }} ·
            {{ nodeText(node.status) }}
            <span v-if="node.actorName"> · {{ node.actorName }}</span>
            <span v-if="node.remark"> · {{ node.remark }}</span>
          </TimelineItem>
          <TimelineItem
            v-for="line in current.logs"
            :key="line.at + line.action"
          >
            {{ store.fmt(line.at) }} {{ line.actor }} {{ line.action }}
            {{ line.remark }}
          </TimelineItem>
        </Timeline>
        <template v-if="canAct">
          <Input.TextArea v-model:value="remark" class="mt-3" :rows="3" />
          <Space class="mt-3" wrap>
            <Button type="primary" @click="approve">通过</Button>
            <Button danger @click="reject">驳回</Button>
          </Space>
          <Space class="mt-3" wrap>
            <Select
              v-model:value="rejectNode"
              allow-clear
              :options="rejectOptions"
              placeholder="驳回节点"
              style="width: 220px"
            />
            <Button @click="rejectTo">指定驳回</Button>
          </Space>
          <Space class="mt-3" wrap>
            <Select
              v-model:value="signId"
              allow-clear
              :options="personOptions"
              placeholder="加签人"
              style="width: 220px"
            />
            <Button @click="sign">加签</Button>
            <Select
              v-model:value="ccId"
              allow-clear
              :options="personOptions"
              placeholder="抄送人"
              style="width: 220px"
            />
            <Button @click="cc">抄送</Button>
          </Space>
        </template>
      </template>
    </Drawer>
  </MdmPage>
</template>
