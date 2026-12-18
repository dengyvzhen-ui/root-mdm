<script lang="ts" setup>
import { Select } from 'ant-design-vue';
import { storeToRefs } from 'pinia';

import { ACTORS } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

const store = useMdmStore();
const { actorId } = storeToRefs(store);

const options = ACTORS.map((item) => ({
  label: `${item.name} · ${item.role}`,
  value: item.id,
}));
</script>

<template>
  <label class="mr-2 flex items-center gap-2">
    <span class="text-sm">身份</span>
    <Select
      v-model:value="actorId"
      :options="options"
      size="small"
      style="width: 168px"
    />
  </label>
</template>
