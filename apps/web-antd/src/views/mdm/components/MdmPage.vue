<script lang="ts" setup>
import { Page } from '@vben/common-ui';

defineOptions({ inheritAttrs: false });

defineProps<{
  title: string;
}>();
</script>

<template>
  <Page :title="title">
    <slot></slot>
  </Page>
</template>
