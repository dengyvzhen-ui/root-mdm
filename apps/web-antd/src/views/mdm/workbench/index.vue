<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { Card, Table, Tabs, Tag } from 'ant-design-vue';

import { ACTORS, DOMAIN_LABEL } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const router = useRouter();
const tab = ref('todo');
const todoPage = usePager();
const donePage = usePager();
const ccPage = usePager();
const latePage = usePager();

const me = computed(() => ACTORS.find((item) => item.id === store.actorId));

const orderColumns = [
  { key: 'id', label: '单号' },
  { key: 'title', label: '标题' },
  { key: 'targetCode', label: '对象' },
  { key: 'statusText', label: '状态' },
  { key: 'createdAt', label: '时间' },
];

function statusText(status: string) {
  if (status === 'approved') {
    return '已通过';
  }
  if (status === 'rejected') {
    return '已驳回';
  }
  return '审批中';
}

function orderRows(
  list: Array<{
    createdAt: string;
    id: string;
    status: string;
    targetCode: string;
    title: string;
  }>,
) {
  return list.map((item) => ({
    createdAt: store.fmt(item.createdAt),
    id: item.id,
    statusText: statusText(item.status),
    targetCode: item.targetCode,
    title: item.title,
  }));
}

const todoRows = computed(() =>
  orderRows(
    store.db.changeOrders.filter((order) =>
      order.nodes.some((node) => store.pendingForMe(node)),
    ),
  ),
);

const doneRows = computed(() => {
  const name = me.value?.name ?? '';
  return orderRows(
    store.db.changeOrders.filter((order) =>
      order.nodes.some(
        (node) => node.status === 'approved' && node.actorName === name,
      ),
    ),
  );
});

const ccRows = computed(() => {
  const id = me.value?.id ?? '';
  return orderRows(
    store.db.changeOrders.filter((order) =>
      (order.ccActorIds ?? []).includes(id),
    ),
  );
});

const lateRows = computed(() => {
  const domain = me.value?.domain;
  return store.db.workOrders
    .filter((order) => {
      if (!domain || !store.orderOverdue(order)) {
        return false;
      }
      if (order.domain === domain) {
        return true;
      }
      return order.escalateLevel >= 2 && domain === 'mdm';
    })
    .map((order) => ({
      domain: DOMAIN_LABEL[order.domain],
      id: order.id,
      targetCode: order.targetCode,
      title: order.title,
    }));
});

const lateColumns = [
  { key: 'id', label: '单号' },
  { key: 'title', label: '标题' },
  { key: 'targetCode', label: '对象' },
  { key: 'domain', label: '责任域' },
];

function openApproval(id: string, reviewed: boolean) {
  router.push({
    path: reviewed ? '/mdm/approval/changes' : '/mdm/approval/inbox',
    query: { id },
  });
}

function openTicket(id: string) {
  router.push({ path: '/mdm/ticket/list', query: { id } });
}
</script>

<template>
  <MdmPage title="工作台">
    <Card>
      <Tabs v-model:active-key="tab">
        <Tabs.TabPane key="todo" tab="待我审">
          <MdmQuery
            :columns="orderColumns"
            :reset-page="todoPage.resetPage"
            :rows="todoRows"
          >
            <template #default="{ rows }">
              <Table
                :data-source="rows"
                :pagination="todoPage.pager"
                row-key="id"
                @change="todoPage.onPage"
              >
                <Table.Column data-index="id" title="单号" width="120" />
                <Table.Column data-index="title" title="标题" />
                <Table.Column
                  data-index="targetCode"
                  title="对象"
                  width="160"
                />
                <Table.Column
                  data-index="statusText"
                  title="状态"
                  width="100"
                />
                <Table.Column title="操作" width="80">
                  <template #default="{ record }">
                    <a @click="openApproval(record.id, false)">打开</a>
                  </template>
                </Table.Column>
              </Table>
            </template>
          </MdmQuery>
        </Tabs.TabPane>
        <Tabs.TabPane key="done" tab="我已审">
          <MdmQuery
            :columns="orderColumns"
            :reset-page="donePage.resetPage"
            :rows="doneRows"
          >
            <template #default="{ rows }">
              <Table
                :data-source="rows"
                :pagination="donePage.pager"
                row-key="id"
                @change="donePage.onPage"
              >
                <Table.Column data-index="id" title="单号" width="120" />
                <Table.Column data-index="title" title="标题" />
                <Table.Column
                  data-index="targetCode"
                  title="对象"
                  width="160"
                />
                <Table.Column
                  data-index="statusText"
                  title="状态"
                  width="100"
                />
                <Table.Column title="操作" width="80">
                  <template #default="{ record }">
                    <a @click="openApproval(record.id, true)">打开</a>
                  </template>
                </Table.Column>
              </Table>
            </template>
          </MdmQuery>
        </Tabs.TabPane>
        <Tabs.TabPane key="cc" tab="抄送我的">
          <MdmQuery
            :columns="orderColumns"
            :reset-page="ccPage.resetPage"
            :rows="ccRows"
          >
            <template #default="{ rows }">
              <Table
                :data-source="rows"
                :pagination="ccPage.pager"
                row-key="id"
                @change="ccPage.onPage"
              >
                <Table.Column data-index="id" title="单号" width="120" />
                <Table.Column data-index="title" title="标题" />
                <Table.Column
                  data-index="targetCode"
                  title="对象"
                  width="160"
                />
                <Table.Column
                  data-index="statusText"
                  title="状态"
                  width="100"
                />
                <Table.Column title="操作" width="80">
                  <template #default="{ record }">
                    <a @click="openApproval(record.id, true)">打开</a>
                  </template>
                </Table.Column>
              </Table>
            </template>
          </MdmQuery>
        </Tabs.TabPane>
      </Tabs>
    </Card>
    <Card class="mt-4" title="已超期">
      <MdmQuery
        :columns="lateColumns"
        :reset-page="latePage.resetPage"
        :rows="lateRows"
      >
        <template #default="{ rows }">
          <Table
            :data-source="rows"
            :pagination="latePage.pager"
            row-key="id"
            @change="latePage.onPage"
          >
            <Table.Column data-index="id" title="单号" width="120" />
            <Table.Column data-index="title" title="标题" />
            <Table.Column data-index="targetCode" title="对象" width="160" />
            <Table.Column data-index="domain" title="责任域" width="120" />
            <Table.Column title="标记" width="90">
              <template #default>
                <Tag color="red">紧急</Tag>
              </template>
            </Table.Column>
            <Table.Column title="操作" width="80">
              <template #default="{ record }">
                <a @click="openTicket(record.id)">打开</a>
              </template>
            </Table.Column>
          </Table>
        </template>
      </MdmQuery>
    </Card>
  </MdmPage>
</template>
