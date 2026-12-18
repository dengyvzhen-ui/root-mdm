<script lang="ts" setup>
import type { AliasType } from '#/mdm/types';

import { computed, ref } from 'vue';

import {
  Button,
  Card,
  FormItem,
  Input,
  message,
  Select,
  Space,
  Table,
  Tag,
} from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const { onPage, pager, resetPage } = usePager();
const probe = ref('HIS-PUMP-2019');
const probeText = ref('');
const aliasCode = ref('');
const aliasType = ref<AliasType>('history');
const masterCode = ref('PSKU-PUMP-WH');

const typeOptions = computed(() => store.enumOptions('aliasType'));

const rows = computed(() =>
  (Array.isArray(store.db.aliases) ? store.db.aliases : []).map((item) => ({
    aliasCode: item.aliasCode,
    masterCode: item.masterCode,
    masterType: item.masterType,
    typeText: store.enumLabel('aliasType', item.aliasType, item.aliasType),
  })),
);

const queryColumns = [
  { key: 'aliasCode', label: '别名' },
  { key: 'typeText', label: '类型' },
  { key: 'masterCode', label: '主码' },
  { key: 'masterType', label: '主码类型' },
];

function resolve() {
  const result = store.recordQuery(probe.value);
  if (result.via === 'none') {
    probeText.value = '没有反解到主码';
    return;
  }
  if (result.via === 'alias') {
    probeText.value = `${store.enumLabel('aliasType', result.alias?.aliasType || '', '别名')} ${result.alias?.aliasCode} → ${result.alias?.masterCode}`;
    return;
  }
  probeText.value = `主码 ${result.master?.code}`;
}

function submit() {
  const result = store.requestAlias({
    aliasCode: aliasCode.value,
    aliasType: aliasType.value,
    masterCode: masterCode.value,
  });
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
  aliasCode.value = '';
}
</script>

<template>
  <MdmPage title="别名反解">
    <div class="mb-4 grid gap-4 md:grid-cols-2">
      <Card title="反解">
        <Space>
          <Input v-model:value="probe" placeholder="主码或别名" />
          <Button type="primary" @click="resolve">反解</Button>
        </Space>
        <p v-if="probeText" class="mt-3">{{ probeText }}</p>
      </Card>
      <Card title="新增别名">
        <FormItem label="别名">
          <Input v-model:value="aliasCode" />
        </FormItem>
        <FormItem label="类型">
          <Select v-model:value="aliasType" :options="typeOptions" />
        </FormItem>
        <FormItem label="主码">
          <Input v-model:value="masterCode" />
        </FormItem>
        <Button type="primary" @click="submit">提交审批</Button>
      </Card>
    </div>
    <MdmQuery :columns="queryColumns" :reset-page="resetPage" :rows="rows">
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="aliasCode"
          @change="onPage"
        >
          <Table.Column data-index="aliasCode" title="别名" />
          <Table.Column title="类型" width="120">
            <template #default="{ record }">
              <Tag>{{ record.typeText }}</Tag>
            </template>
          </Table.Column>
          <Table.Column data-index="masterCode" title="主码" />
          <Table.Column data-index="masterType" title="主码类型" width="140" />
        </Table>
      </template>
    </MdmQuery>
  </MdmPage>
</template>
