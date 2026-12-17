<script lang="ts" setup>
import type { AliasType } from '#/mdm/types';

import { ref } from 'vue';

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

import { ALIAS_LABEL } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const probe = ref('HIS-PUMP-2019');
const probeText = ref('');
const aliasCode = ref('');
const aliasType = ref<AliasType>('history');
const masterCode = ref('PSKU-PUMP-WH');

const typeOptions = Object.entries(ALIAS_LABEL).map(([value, label]) => ({
  label,
  value,
}));

function resolve() {
  const result = store.recordQuery(probe.value);
  if (result.via === 'none') {
    probeText.value = '没有反解到主码';
    return;
  }
  if (result.via === 'alias') {
    probeText.value = `${ALIAS_LABEL[result.alias?.aliasType || ''] || '别名'} ${result.alias?.aliasCode} → ${result.alias?.masterCode}`;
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
  <MdmPage
    description="渠道码、历史码、平台码、PLM 码都只做别名。任何报文都可以反解到唯一主码，别名不会写进主码字段。"
    title="别名反解"
  >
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
    <Table
      :data-source="store.db.aliases"
      :pagination="{ pageSize: 8 }"
      row-key="aliasCode"
    >
      <Table.Column data-index="aliasCode" title="别名" />
      <Table.Column title="类型" width="120">
        <template #default="{ record }">
          <Tag>{{ ALIAS_LABEL[record.aliasType] }}</Tag>
        </template>
      </Table.Column>
      <Table.Column data-index="masterCode" title="主码" />
      <Table.Column data-index="masterType" title="主码类型" width="140" />
    </Table>
  </MdmPage>
</template>
