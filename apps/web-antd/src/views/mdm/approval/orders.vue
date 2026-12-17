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

const route = useRoute();
const store = useMdmStore();
const keyword = ref('');
const status = ref<string | undefined>(undefined);
const open = ref(false);
const currentId = ref('');
const remark = ref('');

const mine = computed(() => route.name === 'MdmInbox');
const current = computed(() =>
  store.db.changeOrders.find((item) => item.id === currentId.value),
);

const rows = computed(() =>
  store.db.changeOrders.filter((order) => {
    if (mine.value) {
      return order.nodes.some((node) => store.pendingForMe(node));
    }
    if (status.value && order.status !== status.value) {
      return false;
    }
    const text = `${order.id}${order.title}${order.targetCode}`.toLowerCase();
    return text.includes(keyword.value.trim().toLowerCase());
  }),
);

const canAct = computed(() =>
  Boolean(current.value?.nodes.some((node) => store.pendingForMe(node))),
);

function show(record: ChangeOrder) {
  currentId.value = record.id;
  remark.value = '';
  open.value = true;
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

watch(
  () => route.name,
  () => {
    open.value = false;
  },
);
</script>

<template>
  <MdmPage
    :description="
      mine
        ? '只显示当前业务身份可以处理的节点。会签要同组都通过，才进入下一组。'
        : '建码、主档变更和跨域会签走审批，按字段归属路由。通过后回写主档。工单不承载这些动作。'
    "
    :title="mine ? '我的审批' : '变更单'"
  >
    <Space class="mb-3">
      <Input
        v-if="!mine"
        v-model:value="keyword"
        allow-clear
        placeholder="搜索单号、标题、对象"
        style="width: 240px"
      />
      <Select
        v-if="!mine"
        v-model:value="status"
        allow-clear
        placeholder="状态"
        :options="[
          { label: '审批中', value: 'approving' },
          { label: '已通过', value: 'approved' },
          { label: '已驳回', value: 'rejected' },
        ]"
        style="width: 140px"
      />
    </Space>
    <Table :data-source="rows" :pagination="{ pageSize: 8 }" row-key="id">
      <Table.Column data-index="id" title="单号" width="110" />
      <Table.Column data-index="title" title="标题" />
      <Table.Column data-index="targetCode" title="对象" width="160" />
      <Table.Column data-index="createdBy" title="提交人" width="150" />
      <Table.Column title="状态" width="100">
        <template #default="{ record }">
          <Tag
            :color="
              record.status === 'approved'
                ? 'green'
                : record.status === 'rejected'
                  ? 'red'
                  : 'blue'
            "
          >
            {{
              record.status === 'approved'
                ? '已通过'
                : record.status === 'rejected'
                  ? '已驳回'
                  : '审批中'
            }}
          </Tag>
        </template>
      </Table.Column>
      <Table.Column title="操作" width="90">
        <template #default="{ record }">
          <Button type="link" @click="show(record)">处理</Button>
        </template>
      </Table.Column>
    </Table>

    <Drawer v-model:open="open" :title="current?.title" width="640">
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
        <pre class="mt-3 overflow-auto rounded bg-gray-50 p-3 text-xs">{{
          JSON.stringify(current.payload, null, 2)
        }}</pre>
        <Timeline class="mt-4">
          <TimelineItem
            v-for="node in current.nodes"
            :key="node.id"
            :color="
              node.status === 'approved'
                ? 'green'
                : node.status === 'rejected'
                  ? 'red'
                  : node.status === 'pending'
                    ? 'blue'
                    : 'gray'
            "
          >
            第 {{ node.group }} 组 ·
            {{
              node.assignMode === 'person' ? '人员' : DOMAIN_LABEL[node.domain]
            }}
            ·
            {{
              ACTORS.find((item) => item.id === node.actorId)?.name ||
              node.roleName
            }}
            · {{ node.mode === 'countersign' ? '会签' : '审批' }} ·
            {{ node.status }}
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
          <Input.TextArea
            v-model:value="remark"
            class="mt-3"
            placeholder="审批意见"
            :rows="3"
          />
          <Space class="mt-3">
            <Button type="primary" @click="approve">通过</Button>
            <Button danger @click="reject">驳回</Button>
          </Space>
        </template>
        <p v-else class="mt-3 text-sm opacity-70">
          当前身份没有待办节点。切换页面顶部的业务身份后再处理。
        </p>
      </template>
    </Drawer>
  </MdmPage>
</template>
