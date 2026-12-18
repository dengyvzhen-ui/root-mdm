<script lang="ts" setup>
import { computed, reactive, ref, watch } from 'vue';

import { Button, Input } from 'ant-design-vue';

const props = defineProps<{
  columns: Array<{ key: string; label: string }>;
  resetPage?: () => void;
  rows: unknown[];
}>();

const extraKeys = ref<string[]>([]);
const values = reactive<Record<string, string>>({});

const activeKeys = computed(() => {
  const base = props.columns.slice(0, 5).map((item) => item.key);
  const extra = extraKeys.value.filter((key) => !base.includes(key));
  return [...base, ...extra];
});

const remain = computed(() =>
  props.columns.filter((item) => !activeKeys.value.includes(item.key)),
);

watch(
  activeKeys,
  (keys) => {
    for (const key of keys) {
      if (values[key] === undefined) {
        values[key] = '';
      }
    }
  },
  { immediate: true },
);

watch(
  () => activeKeys.value.map((key) => values[key] ?? '').join('\u0001'),
  () => {
    props.resetPage?.();
  },
);

function labelOf(key: string) {
  return props.columns.find((item) => item.key === key)?.label ?? key;
}

function textOf(row: unknown, key: string) {
  if (typeof row !== 'object' || row === null) {
    return '';
  }
  const value = Reflect.get(row, key);
  if (value === undefined || value === null) {
    return '';
  }
  return String(value);
}

function addField() {
  const next = remain.value[0];
  if (!next) {
    return;
  }
  extraKeys.value = [...extraKeys.value, next.key];
}

const filtered = computed(() =>
  props.rows.filter((row) => {
    for (const key of activeKeys.value) {
      const query = (values[key] ?? '').trim().toLowerCase();
      if (!query) {
        continue;
      }
      if (!textOf(row, key).toLowerCase().includes(query)) {
        return false;
      }
    }
    return true;
  }),
);
</script>

<template>
  <div>
    <div class="mb-3 flex flex-wrap items-end gap-2">
      <label v-for="key in activeKeys" :key="key" class="flex flex-col gap-1">
        <span class="text-xs opacity-70">{{ labelOf(key) }}</span>
        <Input v-model:value="values[key]" allow-clear style="width: 160px" />
      </label>
      <Button v-if="remain.length > 0" @click="addField">添加</Button>
    </div>
    <slot :rows="filtered"></slot>
  </div>
</template>
