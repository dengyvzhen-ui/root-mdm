<script lang="ts" setup>
import { useRouter } from 'vue-router';

import { Button, Card, message, Tag } from 'ant-design-vue';

import { DOMAIN_LABEL } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const router = useRouter();

const columns = [
  {
    key: 'todo',
    match: (status: string) => status === 'open' || status === 'escalated',
    title: '待补录',
  },
  {
    key: 'domain',
    match: (status: string) => status === 'review_domain',
    title: '领域审核',
  },
  {
    key: 'mdm',
    match: (status: string) => status === 'review_mdm',
    title: '主数据复核',
  },
  {
    key: 'done',
    match: (status: string) => status === 'done',
    title: '已完成',
  },
];

function scan() {
  const count = store.scanSla();
  message.info(count > 0 ? `升级了 ${count} 张工单` : '没有新的超时工单');
}

function open(id: string) {
  router.push({ path: '/mdm/ticket/list', query: { id } });
}
</script>

<template>
  <MdmPage
    description="看板公开工单进度。超时工单会标成已升级，先到领域负责人，再到主数据运营。"
    title="工单看板"
  >
    <Button class="mb-3" @click="scan">执行 SLA 扫描</Button>
    <div class="grid gap-3 md:grid-cols-4">
      <Card
        v-for="column in columns"
        :key="column.key"
        :title="column.title"
        size="small"
      >
        <div
          v-for="item in store.db.workOrders.filter((order) =>
            column.match(order.status),
          )"
          :key="item.id"
          class="mb-2 cursor-pointer rounded border p-2 text-sm"
          @click="open(item.id)"
        >
          <div class="font-medium">{{ item.id }}</div>
          <div>{{ item.title }}</div>
          <div class="mt-1 flex gap-1">
            <Tag>{{ DOMAIN_LABEL[item.domain] }}</Tag>
            <Tag v-if="item.status === 'escalated'" color="orange">
              升级 {{ item.escalateLevel }}
            </Tag>
            <Tag v-if="item.onTime === false" color="red">超时完成</Tag>
          </div>
        </div>
      </Card>
    </div>
  </MdmPage>
</template>
