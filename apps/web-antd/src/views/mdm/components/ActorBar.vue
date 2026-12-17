<script lang="ts" setup>
import { computed } from 'vue';

import { Alert, Select, Tag } from 'ant-design-vue';
import { storeToRefs } from 'pinia';

import { ACTORS, DOMAIN_LABEL } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

const store = useMdmStore();
const { actorId } = storeToRefs(store);

const options = ACTORS.map((item) => ({
  label: `${item.name} · ${item.role}`,
  value: item.id,
}));

const current = computed(() =>
  ACTORS.find((item) => item.id === actorId.value),
);
</script>

<template>
  <Alert class="mb-4" show-icon type="info">
    <template #message>
      <div class="flex flex-wrap items-center gap-3">
        <span>当前业务身份</span>
        <Select
          v-model:value="actorId"
          :options="options"
          size="small"
          style="width: 220px"
        />
        <Tag v-if="current" color="blue">
          {{ DOMAIN_LABEL[current.domain] }}
        </Tag>
        <span class="text-xs opacity-70">
          审批、会签、补录和审核按这个身份执行。登录账号只负责进入系统。
        </span>
      </div>
    </template>
  </Alert>
</template>
