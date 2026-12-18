<script lang="ts" setup>
import type { QualityRule } from '#/mdm/types';

import { computed } from 'vue';

import { Button, Input, message, Select, Switch, Table } from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const rulePage = usePager();
const hitPage = usePager();

const operators = computed(() => store.enumOptions('compareOp'));

const fieldOptions = computed(() => {
  const options = [
    { label: '内径', value: 'innerDia' },
    { label: '外径', value: 'outerDia' },
  ];
  for (const item of store.db.fieldDefs) {
    if (item.kind !== 'element') {
      continue;
    }
    if (options.some((option) => option.value === item.code)) {
      continue;
    }
    options.push({ label: item.name, value: item.code });
    if (options.length >= 40) {
      break;
    }
  }
  return options;
});

const ruleColumns = [
  { key: 'leftKey', label: '左字段' },
  { key: 'operator', label: '运算符' },
  { key: 'rightKey', label: '右字段' },
  { key: 'advice', label: '建议' },
];

const hitColumns = [
  { key: 'targetCode', label: '对象' },
  { key: 'title', label: '建议' },
  { key: 'detail', label: '明细' },
  { key: 'statusText', label: '状态' },
];

const ruleRows = computed(() => store.db.qualityRules);

const hitRows = computed(() =>
  store.db.suggestions
    .filter((item) => item.proposal.action === 'quality')
    .map((item) => ({
      detail: item.detail,
      id: item.id,
      statusText: item.status === 'pending' ? '待处理' : '已处理',
      targetCode: item.targetCode,
      title: item.advice || item.title,
    })),
);

function addRule() {
  const result = store.saveQualityRule({
    advice: '请核对字段',
    enabled: true,
    id: '',
    leftKey: 'innerDia',
    operator: 'gt',
    rightKey: 'outerDia',
  });
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function saveRule(record: QualityRule) {
  const result = store.saveQualityRule(record);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function removeRule(id: string) {
  message.success(store.removeQualityRule(id).message);
}

function scan() {
  const added = store.scanQuality();
  message.success(added > 0 ? `发现 ${added} 条` : '没有新的违规');
}
</script>

<template>
  <MdmPage title="数据质量">
    <div class="mb-3 flex gap-2">
      <Button type="primary" @click="addRule">新增规则</Button>
      <Button @click="scan">扫描</Button>
    </div>
    <MdmQuery
      :columns="ruleColumns"
      :reset-page="rulePage.resetPage"
      :rows="ruleRows"
    >
      <template #default="{ rows }">
        <Table
          :data-source="rows"
          :pagination="rulePage.pager"
          row-key="id"
          @change="rulePage.onPage"
        >
          <Table.Column title="左字段" width="180">
            <template #default="{ record }">
              <Select
                v-model:value="record.leftKey"
                option-filter-prop="label"
                :options="fieldOptions"
                show-search
                style="width: 160px"
              />
            </template>
          </Table.Column>
          <Table.Column title="运算符" width="110">
            <template #default="{ record }">
              <Select
                v-model:value="record.operator"
                :options="operators"
                style="width: 90px"
              />
            </template>
          </Table.Column>
          <Table.Column title="右字段" width="180">
            <template #default="{ record }">
              <Select
                v-model:value="record.rightKey"
                option-filter-prop="label"
                :options="fieldOptions"
                show-search
                style="width: 160px"
              />
            </template>
          </Table.Column>
          <Table.Column title="建议">
            <template #default="{ record }">
              <Input v-model:value="record.advice" />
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
    <div class="mb-3 mt-6 font-medium">巡查结果</div>
    <MdmQuery
      :columns="hitColumns"
      :reset-page="hitPage.resetPage"
      :rows="hitRows"
    >
      <template #default="{ rows }">
        <Table
          :data-source="rows"
          :pagination="hitPage.pager"
          row-key="id"
          @change="hitPage.onPage"
        >
          <Table.Column data-index="targetCode" title="对象" width="200" />
          <Table.Column data-index="title" title="建议" width="200" />
          <Table.Column data-index="detail" title="明细" />
          <Table.Column data-index="statusText" title="状态" width="100" />
        </Table>
      </template>
    </MdmQuery>
  </MdmPage>
</template>
