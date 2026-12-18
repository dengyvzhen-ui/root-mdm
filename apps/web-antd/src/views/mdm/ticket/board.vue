<script lang="ts" setup>
import type { WorkOrder } from '#/mdm/types';

import { computed } from 'vue';
import { useRouter } from 'vue-router';

import { Card, Tag } from 'ant-design-vue';

import { DOMAIN_LABEL } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const router = useRouter();

const columnKeys = [
  'open',
  'escalated',
  'review_domain',
  'review_mdm',
  'done',
  'rejected',
] as const;

const columns = computed(() =>
  columnKeys.map((key) => ({
    key,
    title: store.enumLabel('ticketStatus', key, key),
  })),
);

const grouped = computed(() => {
  const bucket: Record<string, WorkOrder[]> = {};
  for (const column of columns.value) {
    bucket[column.key] = [];
  }
  for (const order of store.db.workOrders) {
    const list = bucket[order.status];
    if (list) {
      list.push(order);
    }
  }
  return bucket;
});

function urgent(order: WorkOrder) {
  return store.orderOverdue(order);
}

function open(id: string) {
  router.push({ path: '/mdm/ticket/list', query: { id } });
}
</script>

<template>
  <MdmPage title="进度看板">
    <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
      <Card
        v-for="column in columns"
        :key="column.key"
        size="small"
        :title="`${column.title} ${grouped[column.key]?.length ?? 0}`"
      >
        <div class="flex max-h-[640px] flex-col gap-2 overflow-auto">
          <button
            v-for="item in grouped[column.key]"
            :key="item.id"
            class="rounded border p-2 text-left text-sm"
            type="button"
            @click="open(item.id)"
          >
            <div class="font-medium">{{ item.id }}</div>
            <div>{{ item.targetCode }}</div>
            <div class="mt-1 flex flex-wrap gap-1">
              <Tag>
                {{
                  store.enumLabel(
                    'domain',
                    item.domain,
                    DOMAIN_LABEL[item.domain],
                  )
                }}
              </Tag>
              <Tag v-if="urgent(item)" color="red">紧急</Tag>
            </div>
          </button>
        </div>
      </Card>
    </div>
  </MdmPage>
</template>
