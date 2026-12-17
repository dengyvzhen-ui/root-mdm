<script lang="ts" setup>
import type { ClearanceLine, ComboLine, FieldSnapshotItem } from '#/mdm/types';

import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import {
  Button,
  Cascader,
  Empty,
  message,
  Select,
  Space,
} from 'ant-design-vue';

import {
  blankFromSnapshot,
  omitNonSaleFields,
  panesFromSnapshot,
} from '#/mdm/sku-template';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import SkuForm from './sku-form.vue';

const store = useMdmStore();
const router = useRouter();
const typePath = ref<string[]>([]);
const templateCode = ref<string | undefined>(undefined);
const ruleCode = ref<string | undefined>(undefined);
const fields = ref<Record<string, string>>({});
const clearance = ref<ClearanceLine[]>([]);
const combo = ref<ComboLine[]>([]);

const brands = computed(() =>
  store.db.brands.map((item) => ({ label: item.name, value: item.code })),
);

function category(code: string) {
  return store.db.skuCategories.find((item) => item.code === code);
}

const options = computed(() => {
  const build = (
    codes: string[],
    parentPath = '',
  ): Array<Record<string, unknown>> =>
    codes.flatMap((code) => {
      const item = category(code);
      if (!item) {
        return [];
      }
      const value = parentPath ? `${parentPath}/${item.code}` : item.code;
      const children = build(item.childCodes, value);
      return [
        {
          children: children.length > 0 ? children : undefined,
          label: item.name,
          value,
        },
      ];
    });
  return build(
    store.db.skuCategories
      .filter((item) => item.level === 1)
      .map((item) => item.code),
  );
});

const categoryCodes = computed(() =>
  typePath.value.map((item) => item.split('/').at(-1) ?? item),
);
const l1 = computed(() => category(categoryCodes.value[0] ?? ''));
const isRd = computed(() => l1.value?.code === 'RD');
const leafReady = computed(
  () =>
    categoryCodes.value.length === 3 &&
    Boolean(category(categoryCodes.value[2] ?? '')),
);
const nonsale = computed(() => {
  const row = category(categoryCodes.value[1] ?? '');
  return row?.code === 'NSALE' || row?.name === '不可销售';
});

const templateOptions = computed(() =>
  store.db.fieldTemplates
    .filter((item) => item.currentVersion > 0)
    .map((item) => ({
      label: `${item.name} v${item.currentVersion}`,
      value: item.code,
    })),
);

const ruleOptions = computed(() =>
  store.db.codeRules
    .filter((item) => item.source === 'non_rd')
    .map((item) => ({
      label: `${item.name} ${item.example}`,
      value: item.code,
    })),
);

const snapshot = computed<FieldSnapshotItem[]>(() => {
  const template = store.db.fieldTemplates.find(
    (item) => item.code === templateCode.value,
  );
  const raw =
    template?.versions.find((item) => item.version === template.currentVersion)
      ?.snapshot ?? [];
  return omitNonSaleFields(raw, nonsale.value);
});

const groups = computed(() => panesFromSnapshot(snapshot.value));

function resetFields() {
  fields.value = blankFromSnapshot(snapshot.value);
  clearance.value = [];
  combo.value = [];
}

function onType(value: unknown) {
  typePath.value = Array.isArray(value) ? value.map(String) : [];
  templateCode.value = store.db.fieldTemplates.find(
    (item) => item.currentVersion > 0,
  )?.code;
  ruleCode.value = store.db.codeRules.find(
    (item) => item.source === 'non_rd',
  )?.code;
  resetFields();
}

function onTemplate(value: unknown) {
  templateCode.value = typeof value === 'string' ? value : undefined;
  resetFields();
}

function missingRequired() {
  for (const item of snapshot.value) {
    if (!item.required || item.auto || item.table) {
      continue;
    }
    if (!fields.value[item.key]?.trim()) {
      return `请填写${item.label}`;
    }
  }
  return '';
}

function save() {
  if (isRd.value || !leafReady.value) {
    return;
  }
  const miss = missingRequired();
  if (miss) {
    message.error(miss);
    return;
  }
  const result = store.createSku({
    categoryPath: [...categoryCodes.value],
    clearanceLines: clearance.value,
    comboLines: combo.value,
    profile: { ...fields.value },
    ruleCode: ruleCode.value ?? '',
    templateCode: templateCode.value ?? '',
  });
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
  onType([]);
}
</script>

<template>
  <MdmPage title="SKU 创建">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-3">
        <span class="shrink-0">类型</span>
        <Cascader
          change-on-select
          :options="options"
          placeholder="请选择类型"
          style="width: 320px"
          :value="typePath"
          @change="onType"
        />
        <template v-if="leafReady && !isRd">
          <Select
            v-model:value="ruleCode"
            :options="ruleOptions"
            placeholder="编码规则"
            style="width: 220px"
          />
          <Select
            v-model:value="templateCode"
            :options="templateOptions"
            placeholder="字段模版"
            style="width: 220px"
            @change="onTemplate"
          />
        </template>
      </div>
      <Space>
        <Button
          href="https://srm.luteos.com/user/login?redirect=%2Fdashboard-srm"
          target="_blank"
          type="link"
        >
          SRM创建入口
        </Button>
        <Button @click="router.push('/mdm/approval/flows')">
          页签审批流配置
        </Button>
      </Space>
    </div>

    <Empty v-if="typePath.length === 0" description="请先选择类型" />
    <div v-else-if="isRd" class="py-10 text-center leading-7">
      <p>产研类由 PLM 同步，商品中心不新建、不改编码。产研编码规则只读。</p>
      <p>
        覆盖产研产品（成品 /
        整机）、半成品、原材料、结构件（含泵体、塑胶件、功能件、电子通用件）。
      </p>
      <p class="opacity-70">
        成品 / 整机进入 SPU—产品 SKU 销售链。半成品、原材料、结构件经 BOM
        关联所属成品，不进入销售链。具体层级与挂接待详设确认。
      </p>
      <Button
        class="mt-4"
        type="primary"
        @click="router.push('/mdm/product/psku')"
      >
        查看已同步的产品 SKU
      </Button>
    </div>
    <Empty v-else-if="!leafReady" description="请选择到三级类型" />
    <template v-else-if="groups.length > 0">
      <SkuForm
        v-model:clearance="clearance"
        v-model:combo="combo"
        v-model:fields="fields"
        :brands="brands"
        :groups="groups"
      />
      <Space class="mt-4">
        <Button @click="onType([])">取消</Button>
        <Button type="primary" @click="save">保存</Button>
      </Space>
    </template>
    <Empty v-else description="请选择已发布的字段模版" />
  </MdmPage>
</template>
