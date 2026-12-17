<script lang="ts" setup>
import { computed, ref } from 'vue';

import { Button, Input, message, Select, Table, Tag } from 'ant-design-vue';

import { GOVERNANCE_META } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const sourceCode = ref<string | undefined>(undefined);
const newCode = ref('');
const newName = ref('');

const options = computed(() =>
  store.db.productSkus
    .filter((item) => item.authoritative)
    .map((item) => ({ label: `${item.code} ${item.name}`, value: item.code })),
);

const derived = computed(() =>
  store.db.productSkus.filter((item) => item.derivedFrom),
);

function submit() {
  if (!sourceCode.value) {
    message.error('请选择来源 SKU');
    return;
  }
  const result = store.derive(sourceCode.value, newCode.value, newName.value);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
  newCode.value = '';
  newName.value = '';
}
</script>

<template>
  <MdmPage title="衍生 SKU">
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <Select
        v-model:value="sourceCode"
        allow-clear
        :options="options"
        placeholder="来源 SKU"
        show-search
        option-filter-prop="label"
        style="width: 320px"
      />
      <Input
        v-model:value="newCode"
        placeholder="新编码"
        style="width: 200px"
      />
      <Input
        v-model:value="newName"
        placeholder="新名称"
        style="width: 240px"
      />
      <Button type="primary" @click="submit">提交</Button>
    </div>
    <Table :data-source="derived" :pagination="false" row-key="code">
      <Table.Column data-index="code" title="SKU" width="180" />
      <Table.Column data-index="name" title="名称" />
      <Table.Column data-index="derivedFrom" title="来源" width="180" />
      <Table.Column title="状态" width="100">
        <template #default="{ record }">
          <Tag :color="GOVERNANCE_META[record.governance]?.color">
            {{ GOVERNANCE_META[record.governance]?.label }}
          </Tag>
        </template>
      </Table.Column>
    </Table>
  </MdmPage>
</template>
