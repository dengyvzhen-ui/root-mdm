<script lang="ts" setup>
import type { ClearanceLine, ComboLine } from '#/mdm/types';

import { computed, ref, watch } from 'vue';

import { useMdmStore } from '#/mdm/store';

import SkuForm from '../product/sku-form.vue';
import ContentDrawer from './ContentDrawer.vue';

const props = defineProps<{
  code: string;
}>();
const open = defineModel<boolean>('open', { required: true });
const store = useMdmStore();
const fields = ref<Record<string, string>>({});
const clearance = ref<ClearanceLine[]>([]);
const combo = ref<ComboLine[]>([]);

const sku = computed(() =>
  store.db.productSkus.find((item) => item.code === props.code),
);

const groups = computed(() =>
  sku.value ? store.skuPanes(sku.value.code) : [],
);

const brands = computed(() =>
  store.db.brands.map((item) => ({ label: item.name, value: item.code })),
);

watch(
  [open, () => props.code, () => sku.value?.updatedAt],
  () => {
    const current = sku.value;
    if (!current) {
      return;
    }
    const profile: Record<string, string> = {};
    if (current.profile) {
      Object.assign(profile, current.profile);
    }
    for (const pane of store.skuPanes(current.code)) {
      for (const field of pane.fields) {
        if (profile[field.key] === undefined) {
          profile[field.key] = '';
        }
      }
    }
    profile.skuCode = current.code;
    if (!profile.skuNameCn) {
      profile.skuNameCn = current.name;
    }
    fields.value = profile;
    clearance.value = (current.clearanceLines ?? []).map((item) => ({
      ...item,
    }));
    combo.value = (current.comboLines ?? []).map((item) => ({ ...item }));
  },
  { immediate: true },
);
</script>

<template>
  <ContentDrawer v-model:open="open" :title="code">
    <SkuForm
      v-if="groups.length > 0"
      v-model:clearance="clearance"
      v-model:combo="combo"
      v-model:fields="fields"
      :brands="brands"
      :groups="groups"
      readonly
    />
  </ContentDrawer>
</template>
