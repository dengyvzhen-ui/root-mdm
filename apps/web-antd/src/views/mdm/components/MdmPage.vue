<script lang="ts" setup>
import { Page } from '@vben/common-ui';

import ActorBar from './ActorBar.vue';

defineProps<{
  description?: string;
  title: string;
}>();
</script>

<template>
  <Page :description="description" :title="title">
    <ActorBar />
    <slot></slot>
  </Page>
</template>
