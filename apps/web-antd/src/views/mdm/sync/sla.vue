<script lang="ts" setup>
import type { SlaReason, SlaRule } from '#/mdm/types';

import { computed } from 'vue';

import {
  Button,
  Input,
  InputNumber,
  message,
  Select,
  Switch,
  Table,
} from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const rulePage = usePager();
const reasonPage = usePager();

const scopeOptions = computed(() => store.enumOptions('slaScope'));
const domainOptions = computed(() => store.enumOptions('domain'));
const kindOptions = computed(() => store.enumOptions('ticketKind'));

const ruleColumns = [
  { key: 'scopeText', label: '分类' },
  { key: 'categoryText', label: '对象' },
  { key: 'hours', label: '时限' },
  { key: 'escalateHours', label: '升级' },
  { key: 'script', label: '脚本' },
];

const reasonColumns = [
  { key: 'name', label: '超期原因' },
  { key: 'enabledText', label: '启用' },
];

function categoryOptions(scope: SlaRule['scope']) {
  if (scope === 'domain') {
    return domainOptions.value;
  }
  return kindOptions.value;
}

function categoryText(rule: SlaRule) {
  const options = categoryOptions(rule.scope);
  return (
    options.find((item) => item.value === rule.category)?.label ?? rule.category
  );
}

const ruleRows = () =>
  store.db.slaRules.map((item) => ({
    ...item,
    categoryText: categoryText(item),
    scopeText: store.enumLabel('slaScope', item.scope, item.scope),
  }));

const reasonRows = () =>
  store.db.slaReasons.map((item) => ({
    ...item,
    enabledText: item.enabled ? '是' : '否',
  }));

function addRule() {
  const result = store.saveSlaRule({
    category: 'mdm',
    enabled: true,
    escalateHours: 24,
    hours: 24,
    id: '',
    scope: 'domain',
    script: '',
  });
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function saveRule(record: SlaRule) {
  const result = store.saveSlaRule(record);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function removeRule(id: string) {
  message.success(store.removeSlaRule(id).message);
}

function addReason() {
  const result = store.saveSlaReason({ enabled: true, id: '', name: '新原因' });
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function saveReason(record: SlaReason) {
  const result = store.saveSlaReason(record);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function removeReason(id: string) {
  message.success(store.removeSlaReason(id).message);
}

function scan() {
  const count = store.scanSla();
  message.info(count > 0 ? `升级了 ${count} 张工单` : '没有新的超时工单');
}
</script>

<template>
  <MdmPage title="SLA 设计">
    <div class="mb-3 flex gap-2">
      <Button type="primary" @click="addRule">新增规则</Button>
      <Button @click="scan">执行 SLA 扫描</Button>
    </div>
    <MdmQuery
      :columns="ruleColumns"
      :reset-page="rulePage.resetPage"
      :rows="ruleRows()"
    >
      <template #default="{ rows }">
        <Table
          :data-source="rows"
          :pagination="rulePage.pager"
          row-key="id"
          @change="rulePage.onPage"
        >
          <Table.Column title="分类" width="120">
            <template #default="{ record }">
              <Select
                v-model:value="record.scope"
                :options="scopeOptions"
                style="width: 110px"
              />
            </template>
          </Table.Column>
          <Table.Column title="对象" width="140">
            <template #default="{ record }">
              <Select
                v-model:value="record.category"
                :options="categoryOptions(record.scope)"
                style="width: 130px"
              />
            </template>
          </Table.Column>
          <Table.Column title="时限(小时)" width="120">
            <template #default="{ record }">
              <InputNumber v-model:value="record.hours" :min="1" />
            </template>
          </Table.Column>
          <Table.Column title="升级(小时)" width="120">
            <template #default="{ record }">
              <InputNumber v-model:value="record.escalateHours" :min="1" />
            </template>
          </Table.Column>
          <Table.Column title="脚本">
            <template #default="{ record }">
              <Input v-model:value="record.script" />
            </template>
          </Table.Column>
          <Table.Column title="启用" width="80">
            <template #default="{ record }">
              <Switch v-model:checked="record.enabled" />
            </template>
          </Table.Column>
          <Table.Column title="操作" width="140">
            <template #default="{ record }">
              <Button type="link" @click="saveRule(record)">保存</Button>
              <Button danger type="link" @click="removeRule(record.id)">
                删除
              </Button>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>

    <div class="mb-3 mt-6">
      <Button type="primary" @click="addReason">新增原因</Button>
    </div>
    <MdmQuery
      :columns="reasonColumns"
      :reset-page="reasonPage.resetPage"
      :rows="reasonRows()"
    >
      <template #default="{ rows }">
        <Table
          :data-source="rows"
          :pagination="reasonPage.pager"
          row-key="id"
          @change="reasonPage.onPage"
        >
          <Table.Column title="超期原因">
            <template #default="{ record }">
              <Input v-model:value="record.name" />
            </template>
          </Table.Column>
          <Table.Column title="启用" width="90">
            <template #default="{ record }">
              <Switch v-model:checked="record.enabled" />
            </template>
          </Table.Column>
          <Table.Column title="操作" width="140">
            <template #default="{ record }">
              <Button type="link" @click="saveReason(record)">保存</Button>
              <Button danger type="link" @click="removeReason(record.id)">
                删除
              </Button>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>
  </MdmPage>
</template>
