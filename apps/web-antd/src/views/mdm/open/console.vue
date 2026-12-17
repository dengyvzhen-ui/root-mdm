<script lang="ts" setup>
import { computed, ref } from 'vue';

import { Button, Card, Input, Space, Table } from 'ant-design-vue';

import { LIFECYCLE_META } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const code = ref('HIS-PUMP-2019');
const queried = ref(false);

const resolved = computed(() =>
  queried.value ? store.resolveCode(code.value) : undefined,
);
const calls = computed(() =>
  store.db.logs.filter((item) => item.action === '统一查询').slice(0, 8),
);

const contract = computed(() => {
  const hit = resolved.value;
  if (!hit || hit.via === 'none') {
    return null;
  }
  const master = hit.master;
  if (!master) {
    return { alias: hit.via === 'alias' ? hit.alias : undefined, master: null };
  }
  if ('lifecycle' in master) {
    return {
      alias: hit.via === 'alias' ? hit.alias : undefined,
      channelBoundary: '渠道上下架不在本响应中定义',
      lifecycle: LIFECYCLE_META[master.lifecycle].label,
      masterCode: master.code,
      name: master.name,
      version: master.version,
    };
  }
  return {
    alias: hit.via === 'alias' ? hit.alias : undefined,
    masterCode: master.code,
    name: 'name' in master ? master.name : master.supplierName,
    version: master.version,
  };
});

function query() {
  store.recordQuery(code.value);
  queried.value = true;
}
</script>

<template>
  <MdmPage
    description="下游通过统一查询按主码或别名取当前版本。这里是给业务看的查询台，调用会留下日志。"
    title="统一查询"
  >
    <Space>
      <Input
        v-model:value="code"
        placeholder="主码、历史码、平台码、PLM 码"
        style="width: 320px"
        @press-enter="query"
      />
      <Button type="primary" @click="query">查询</Button>
    </Space>
    <Card v-if="queried" class="mt-4" title="响应">
      <pre class="overflow-auto text-xs">{{
        JSON.stringify(contract ?? { message: '未反解到主码' }, null, 2)
      }}</pre>
    </Card>
    <Card class="mt-4" title="最近调用">
      <Table :data-source="calls" :pagination="false" row-key="id" size="small">
        <Table.Column title="时间" width="170">
          <template #default="{ record }">{{ store.fmt(record.at) }}</template>
        </Table.Column>
        <Table.Column data-index="actor" title="调用人" width="160" />
        <Table.Column data-index="objectCode" title="入参" />
        <Table.Column data-index="detail" title="命中方式" width="120" />
      </Table>
    </Card>
  </MdmPage>
</template>
