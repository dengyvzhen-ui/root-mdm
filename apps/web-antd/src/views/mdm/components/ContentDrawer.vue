<script lang="ts" setup>
import { onBeforeUnmount, ref, watch } from 'vue';

import { Drawer } from 'ant-design-vue';

defineProps<{
  title?: string;
}>();

const open = defineModel<boolean>('open', { required: true });

const box = ref({
  height: '100%',
  left: '0px',
  top: '0px',
  width: '100%',
});
const width = ref<number | string>('100%');

function measure() {
  const el = document.querySelector('#__vben_main_content');
  if (!(el instanceof HTMLElement)) {
    return;
  }
  const rect = el.getBoundingClientRect();
  if (rect.width < 80 || rect.height < 80) {
    return;
  }
  box.value = {
    height: `${rect.height}px`,
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
  };
  width.value = rect.width;
}

function onResize() {
  if (open.value) {
    measure();
  }
}

watch(open, (value) => {
  if (value) {
    measure();
  }
});

window.addEventListener('resize', onResize);
onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize);
});
</script>

<template>
  <Drawer
    v-model:open="open"
    :destroy-on-close="false"
    :root-style="{
      bottom: 'auto',
      height: box.height,
      inset: 'auto',
      left: box.left,
      position: 'fixed',
      right: 'auto',
      top: box.top,
      width: box.width,
    }"
    :title="title"
    :width="width"
  >
    <slot></slot>
  </Drawer>
</template>
