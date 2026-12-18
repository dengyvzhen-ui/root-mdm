<script lang="ts" setup>
import type { StatusRule, StatusTarget } from '#/mdm/types';

import { computed, reactive, ref } from 'vue';

import {
  Button,
  message,
  Popconfirm,
  Select,
  Space,
  Table,
} from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

const store = useMdmStore();
const target = ref<StatusTarget>('sku');
const draft = reactive({ fromCode: '', toCode: '' });

function lifeRank(row: { code: string; no: number }) {
  if (row.code === 'GA') {
    return 2.5;
  }
  if (row.no === 0) {
    return 90;
  }
  return row.no;
}

const centers = computed(() => {
  const list = Array.isArray(store.db.centerLifecycles)
    ? store.db.centerLifecycles
    : [];
  return [...list].toSorted((a, b) => lifeRank(a) - lifeRank(b));
});

const centerOptions = computed(() =>
  centers.value.map((item) => ({ label: item.name, value: item.code })),
);

const targetOptions = [
  { label: '商品', value: 'spu' },
  { label: 'SKU', value: 'sku' },
];

const flows = computed(() => {
  const list = Array.isArray(store.db.flows) ? store.db.flows : [];
  return list.map((item) => ({ label: item.name, value: item.code }));
});

const nextFlowOptions = computed(() => [
  { label: '不审批，直接流转', value: '' },
  ...flows.value,
]);

const sameFlowOptions = computed(() => [
  { label: '不配置，按字段会签', value: '' },
  ...flows.value,
]);

const rules = computed(() =>
  Array.isArray(store.db.statusRules) ? store.db.statusRules : [],
);

function nameOf(code: string) {
  return centers.value.find((item) => item.code === code)?.name ?? code;
}

function rowsOf(kind: StatusRule['kind']) {
  return rules.value
    .filter((item) => item.target === target.value && item.kind === kind)
    .map((item) => ({
      ...item,
      fromText: nameOf(item.fromCode),
      toText: nameOf(item.toCode),
    }));
}

const nextRows = computed(() => rowsOf('next'));
const sameRows = computed(() => rowsOf('same'));

function flowText(value: unknown) {
  if (typeof value === 'string') {
    return value;
  }
  return '';
}

function onFlow(record: StatusRule, value: unknown) {
  const result = store.saveStatusRule({
    flowCode: flowText(value),
    fromCode: record.fromCode,
    id: record.id,
    kind: record.kind,
    target: record.target,
    toCode: record.toCode,
  });
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function add() {
  const result = store.saveStatusRule({
    flowCode: '',
    fromCode: draft.fromCode,
    kind: 'next',
    target: target.value,
    toCode: draft.toCode,
  });
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function remove(id: string) {
  const result = store.removeStatusRule(id);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}
</script>

<template>
  <div>
    <div class="mb-3 flex flex-wrap items-center gap-2">
      <Select
        v-model:value="target"
        :options="targetOptions"
        style="width: 120px"
      />
      <Select
        v-model:value="draft.fromCode"
        :options="centerOptions"
        placeholder="当前状态"
        style="width: 140px"
      />
      <Select
        v-model:value="draft.toCode"
        :options="centerOptions"
        placeholder="下一状态"
        style="width: 140px"
      />
      <Button type="primary" @click="add">新增流转</Button>
    </div>
    <div class="mb-2 font-medium">流转到下一状态</div>
    <Table
      class="mb-4"
      :data-source="nextRows"
      :pagination="false"
      row-key="id"
      size="small"
    >
      <Table.Column data-index="fromText" title="当前状态" width="140" />
      <Table.Column data-index="toText" title="下一状态" width="140" />
      <Table.Column title="审批流">
        <template #default="{ record }">
          <Select
            :options="nextFlowOptions"
            style="width: 220px"
            :value="record.flowCode"
            @change="(value) => onFlow(record, value)"
          />
        </template>
      </Table.Column>
      <Table.Column title="操作" width="80">
        <template #default="{ record }">
          <Popconfirm title="删除该流转？" @confirm="remove(record.id)">
            <Button danger type="link">删除</Button>
          </Popconfirm>
        </template>
      </Table.Column>
    </Table>
    <div class="mb-2 font-medium">同一状态内的变更</div>
    <Table
      :data-source="sameRows"
      :pagination="false"
      row-key="id"
      size="small"
    >
      <Table.Column data-index="fromText" title="状态" width="160" />
      <Table.Column title="审批流">
        <template #default="{ record }">
          <Space>
            <Select
              :options="sameFlowOptions"
              style="width: 240px"
              :value="record.flowCode"
              @change="(value) => onFlow(record, value)"
            />
          </Space>
        </template>
      </Table.Column>
    </Table>
  </div>
</template>
