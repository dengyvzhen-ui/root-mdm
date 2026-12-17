<script lang="ts" setup>
import type { Domain, WorkOrder } from '#/mdm/types';

import { computed, reactive, ref, watch } from 'vue';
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
import { storeToRefs } from 'pinia';

import { ACTORS, DOMAIN_LABEL } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

function domainLabel(domain: string) {
  return DOMAIN_LABEL[domain as Domain] ?? domain;
}

const route = useRoute();
const store = useMdmStore();
const { actorId } = storeToRefs(store);
const domainFilter = ref<string | undefined>(undefined);
const statusFilter = ref<string | undefined>(undefined);
const open = ref(false);
const currentId = ref('');
const values = reactive<Record<string, string>>({});
const remark = ref('');

const domain = computed(
  () => ACTORS.find((item) => item.id === actorId.value)?.domain,
);
const current = computed(() =>
  store.db.workOrders.find((item) => item.id === currentId.value),
);

const rows = computed(() =>
  store.db.workOrders.filter((item) => {
    if (domainFilter.value && item.domain !== domainFilter.value) {
      return false;
    }
    if (statusFilter.value && item.status !== statusFilter.value) {
      return false;
    }
    return true;
  }),
);

const statusLabel: Record<string, string> = {
  done: '已完成',
  escalated: '已升级',
  open: '待补录',
  rejected: '已驳回',
  review_domain: '领域审核',
  review_mdm: '主数据复核',
};

function show(record: WorkOrder) {
  currentId.value = record.id;
  remark.value = '';
  for (const key of Object.keys(values)) {
    delete values[key];
  }
  for (const field of record.fields) {
    values[field.key] = field.value;
  }
  open.value = true;
}

function saveFill() {
  const result = store.fillWorkOrder(currentId.value, { ...values });
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function submitFill() {
  const saved = store.fillWorkOrder(currentId.value, { ...values });
  if (!saved.ok) {
    message.error(saved.message);
    return;
  }
  const result = store.submitWorkOrder(currentId.value);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function review(pass: boolean) {
  const result = store.reviewWorkOrder(currentId.value, pass, remark.value);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function scan() {
  const count = store.scanSla();
  message.info(count > 0 ? `升级了 ${count} 张工单` : '没有新的超时工单');
}

watch(
  () => route.query.id,
  (id) => {
    if (!id) {
      return;
    }
    const found = store.db.workOrders.find((item) => item.id === String(id));
    if (found) {
      show(found);
    }
  },
  { immediate: true },
);
</script>

<template>
  <MdmPage
    description="工单只承接补录：缺字段按责任域拆单，限时补录并审核，通过后回写主档。建码、主档变更和会签走审批，不在工单里改状态或改类。"
    title="工单列表"
  >
    <Space class="mb-3" wrap>
      <Select
        v-model:value="domainFilter"
        allow-clear
        placeholder="责任域"
        :options="
          Object.entries(DOMAIN_LABEL).map(([value, label]) => ({
            label,
            value,
          }))
        "
        style="width: 140px"
      />
      <Select
        v-model:value="statusFilter"
        allow-clear
        placeholder="状态"
        :options="
          Object.entries(statusLabel).map(([value, label]) => ({
            label,
            value,
          }))
        "
        style="width: 140px"
      />
      <Button @click="scan">执行 SLA 扫描</Button>
      <Tag>当前身份域：{{ domain ? DOMAIN_LABEL[domain] : '' }}</Tag>
    </Space>
    <Table :data-source="rows" :pagination="{ pageSize: 8 }" row-key="id">
      <Table.Column data-index="id" title="单号" width="110" />
      <Table.Column data-index="title" title="标题" />
      <Table.Column title="责任域" width="120">
        <template #default="{ record }">
          {{ domainLabel(record.domain) }}
        </template>
      </Table.Column>
      <Table.Column title="状态" width="120">
        <template #default="{ record }">
          <Tag :color="record.status === 'escalated' ? 'orange' : 'blue'">
            {{ statusLabel[record.status] }}
          </Tag>
        </template>
      </Table.Column>
      <Table.Column title="时限" width="160">
        <template #default="{ record }">
          {{ store.fmt(record.originDueAt) }}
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
        <Descriptions :column="2" size="small">
          <DescriptionsItem label="单号">{{ current.id }}</DescriptionsItem>
          <DescriptionsItem label="对象">
            {{ current.targetCode }}
          </DescriptionsItem>
          <DescriptionsItem label="升级层级">
            {{ current.escalateLevel }}
          </DescriptionsItem>
          <DescriptionsItem label="SLA">
            {{ current.slaHours }} 小时
          </DescriptionsItem>
        </Descriptions>
        <div v-for="field in current.fields" :key="field.key" class="mt-3">
          <div class="mb-1 text-sm">{{ field.label }}</div>
          <Input
            v-model:value="values[field.key]"
            :disabled="!['escalated', 'open'].includes(current.status)"
            :placeholder="field.hint"
          />
        </div>
        <Space
          v-if="['escalated', 'open'].includes(current.status)"
          class="mt-3"
        >
          <Button @click="saveFill">保存补录</Button>
          <Button type="primary" @click="submitFill">提交审核</Button>
        </Space>
        <template
          v-if="['review_domain', 'review_mdm'].includes(current.status)"
        >
          <Input.TextArea
            v-model:value="remark"
            class="mt-3"
            placeholder="审核意见"
            :rows="3"
          />
          <Space class="mt-3">
            <Button type="primary" @click="review(true)">通过</Button>
            <Button danger @click="review(false)">驳回</Button>
          </Space>
        </template>
        <Timeline class="mt-4">
          <TimelineItem
            v-for="line in current.logs"
            :key="line.at + line.action"
          >
            {{ store.fmt(line.at) }} {{ line.actor }} {{ line.action }}
            {{ line.remark }}
          </TimelineItem>
        </Timeline>
      </template>
    </Drawer>
  </MdmPage>
</template>
