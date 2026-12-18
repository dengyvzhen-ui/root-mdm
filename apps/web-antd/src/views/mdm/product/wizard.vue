<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';

import { Button, Select } from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const PLM_URL = 'https://plm.luteos.site/';
const SRM_URL = 'https://srm.luteos.com/user/login?redirect=%2Fdashboard-srm';

const store = useMdmStore();
const route = useRoute();
const laneCode = ref<string | undefined>(undefined);
const isMaterial = computed(() => route.meta.createKind === 'material');
const pageTitle = computed(() => (isMaterial.value ? '物料创建' : '商品创建'));
const objectName = computed(() => (isMaterial.value ? '物料' : '商品'));

const options = computed(() =>
  store.db.skuCategories
    .filter((item) => item.level === 1)
    .map((item) => ({ label: item.name, value: item.code })),
);

const laneName = computed(
  () =>
    options.value.find((item) => item.value === laneCode.value)?.label ?? '',
);

const lane = computed(() => {
  if (!laneCode.value) {
    return '';
  }
  if (laneCode.value === 'RD') {
    return 'plm';
  }
  return 'srm';
});

const targetUrl = computed(() => (lane.value === 'plm' ? PLM_URL : SRM_URL));

function onType(value: unknown) {
  laneCode.value = typeof value === 'string' ? value : undefined;
}

function jump() {
  if (!lane.value) {
    return;
  }
  window.open(targetUrl.value, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <MdmPage :title="pageTitle">
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <span class="shrink-0">分类</span>
      <Select
        allow-clear
        :options="options"
        placeholder="请选择产研或非产研"
        style="width: 280px"
        :value="laneCode"
        @change="onType"
      />
    </div>

    <div v-if="lane" class="max-w-xl rounded border p-6">
      <div class="text-base font-medium">{{ laneName }}{{ objectName }}</div>
      <p v-if="lane === 'plm'" class="mt-3 leading-7">
        这是产研{{ objectName }}。请到 PLM
        创建，创建完成后由数据同步回商品中心。这里只做指引，不在商品中心新建。
      </p>
      <p v-else class="mt-3 leading-7">
        这是非产研{{ objectName }}。请到 SRM
        创建，创建完成后同步回商品中心。这里只做指引，不在商品中心新建。
      </p>
      <Button class="mt-4" type="primary" @click="jump">
        {{ lane === 'plm' ? '前往 PLM 创建' : '前往 SRM 创建' }}
      </Button>
      <div class="mt-2 text-xs opacity-60">{{ targetUrl }}</div>
    </div>
  </MdmPage>
</template>
