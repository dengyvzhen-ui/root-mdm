<script lang="ts" setup>
import { computed } from 'vue';

import { Button, message, Select, Switch } from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

const store = useMdmStore();

const policy = computed(() => store.db.publishPolicy);

const intervals = computed(() =>
  store.enumOptions('publishInterval').map((item) => ({
    label: item.label,
    value: Number(item.value),
  })),
);

function toggle(key: 'manual' | 'scheduled', value: boolean) {
  const result = store.setPublishPolicy({ [key]: value });
  if (!result.ok) {
    message.warning(result.message);
  }
}

function changeInterval(value: unknown) {
  const minutes = typeof value === 'number' ? value : 60;
  store.setPublishPolicy({ intervalMinutes: minutes });
}

function runNow() {
  const result = store.runScheduledPublish(true);
  if (result.count > 0) {
    message.success(result.message);
    return;
  }
  message.info(result.message);
}
</script>

<template>
  <div v-if="policy" class="mb-4 rounded border p-3">
    <div class="mb-2 font-medium">发布方式</div>
    <div class="flex flex-wrap items-center gap-4">
      <span class="flex items-center gap-2">
        手动发布
        <Switch
          :checked="policy.manual"
          @change="(value) => toggle('manual', Boolean(value))"
        />
      </span>
      <span class="flex items-center gap-2">
        定时发布
        <Switch
          :checked="policy.scheduled"
          @change="(value) => toggle('scheduled', Boolean(value))"
        />
      </span>
      <Select
        v-if="policy.scheduled"
        :options="intervals"
        :value="policy.intervalMinutes"
        style="width: 140px"
        @change="changeInterval"
      />
      <Button v-if="policy.scheduled" @click="runNow">立即执行一次</Button>
      <span v-if="policy.lastRunAt" class="text-sm opacity-70">
        上次执行 {{ policy.lastRunAt }}
      </span>
    </div>
  </div>
</template>
