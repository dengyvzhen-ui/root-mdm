<script lang="ts" setup>
import type {
  ClearanceLine,
  ComboLine,
  Lifecycle,
  ProductSku,
} from '#/mdm/types';

import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';

import {
  Button,
  Drawer,
  Input,
  message,
  Select,
  Table,
  Tag,
} from 'ant-design-vue';

import { GOVERNANCE_META, LIFECYCLE_META, PLM_STATUSES } from '#/mdm/constants';
import {
  blankFromSnapshot,
  blankProfile,
  omitNonSaleFields,
  paneByKey,
  panesFromSnapshot,
} from '#/mdm/sku-template';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import SkuForm from './sku-form.vue';

function lifeMeta(lifecycle: string) {
  return LIFECYCLE_META[lifecycle as Lifecycle];
}

const store = useMdmStore();
const router = useRouter();
const keyword = ref('');
const open = ref(false);
const current = ref<null | ProductSku>(null);
const plmStatus = ref('设计中');
const life = ref<Lifecycle>('on_sale');
const fields = ref<Record<string, string>>({});
const clearance = ref<ClearanceLine[]>([]);
const combo = ref<ComboLine[]>([]);
const patch = reactive({
  channelHint: '',
  gtin: '',
  hsCode: '',
  name: '',
  spec: '',
});

const rows = computed(() =>
  store.db.productSkus.filter((item) =>
    `${item.code}${item.name}`
      .toLowerCase()
      .includes(keyword.value.trim().toLowerCase()),
  ),
);

const supplies = computed(() =>
  store.db.supplySkus.filter(
    (item) => item.productSkuCode === current.value?.code,
  ),
);

const skuType = computed(() =>
  (store.db.productTypes ?? []).find(
    (item) => item.code === current.value?.skuTypeCode,
  ),
);

const brands = computed(() =>
  store.db.brands.map((item) => ({ label: item.name, value: item.code })),
);

function typeName(code?: string) {
  if (!code) {
    return '—';
  }
  return (
    (store.db.productTypes ?? []).find((item) => item.code === code)?.name ??
    code
  );
}

function typeLabel(record: ProductSku) {
  if (record.categoryPath?.length) {
    return record.categoryPath
      .map(
        (code) =>
          store.db.skuCategories.find((item) => item.code === code)?.name ??
          code,
      )
      .join(' / ');
  }
  return typeName(record.skuTypeCode);
}

const nonsale = computed(() =>
  Boolean(current.value?.categoryPath?.includes('NSALE')),
);

const formGroups = computed(() => {
  if (current.value?.fieldSnapshot?.length) {
    return panesFromSnapshot(
      omitNonSaleFields(current.value.fieldSnapshot, nonsale.value),
    );
  }
  return (skuType.value?.panes ?? [])
    .map((key) => paneByKey(key))
    .filter((item) => item !== undefined);
});

function show(record: ProductSku) {
  current.value = record;
  plmStatus.value = record.plmStatus || '设计中';
  life.value = record.lifecycle;
  patch.name = record.name;
  patch.spec = record.spec;
  patch.gtin = record.gtin;
  patch.hsCode = record.hsCode;
  patch.channelHint = record.channelHint;
  const panes =
    (store.db.productTypes ?? []).find(
      (item) => item.code === record.skuTypeCode,
    )?.panes ?? [];
  const base = record.fieldSnapshot?.length
    ? blankFromSnapshot(record.fieldSnapshot)
    : blankProfile(panes);
  fields.value = {
    ...base,
    ...record.profile,
    skuCode: record.code,
    skuNameCn: record.profile?.skuNameCn || record.name,
  };
  clearance.value = (record.clearanceLines ?? []).map((item) => ({ ...item }));
  combo.value = (record.comboLines ?? []).map((item) => ({ ...item }));
  open.value = true;
}

function sync() {
  if (!current.value) {
    return;
  }
  const result = store.syncPlm(current.value.code, plmStatus.value);
  if (result.ok) {
    message.success(result.message);
  } else {
    message.error(result.message);
  }
}

function submitChange() {
  if (!current.value) {
    return;
  }
  const diff: Record<string, string> = {};
  const source = current.value;
  for (const key of [
    'name',
    'spec',
    'gtin',
    'hsCode',
    'channelHint',
  ] as const) {
    if (patch[key] !== source[key]) {
      diff[key] = patch[key];
    }
  }
  const result = store.requestMasterChange('productSku', source.code, diff);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function submitProfile() {
  if (!current.value) {
    return;
  }
  const result = store.submitSkuProfile(
    current.value.code,
    { ...fields.value },
    clearance.value,
    combo.value,
  );
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
  open.value = false;
}

const rdReadonly = computed(() => current.value?.track === 'rd');

const supplements = computed(() =>
  store.db.workOrders.filter(
    (item) =>
      item.targetCode === current.value?.code && item.kind === 'supplement',
  ),
);

function publish() {
  if (!current.value) {
    return;
  }
  const result = store.publishSku(current.value.code);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function submitLife() {
  if (!current.value) {
    return;
  }
  const result = store.requestLifecycle(current.value.code, life.value);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}
</script>

<template>
  <MdmPage title="SKU 列表">
    <Input
      v-model:value="keyword"
      allow-clear
      class="mb-3"
      placeholder="搜索编码或名称"
      style="width: 280px"
    />
    <Table
      :data-source="rows"
      :pagination="{ pageSize: 8 }"
      row-key="code"
      :scroll="{ x: 1100 }"
    >
      <Table.Column data-index="code" fixed="left" title="SKU" width="170" />
      <Table.Column data-index="name" title="名称" width="220" />
      <Table.Column title="类型" width="220">
        <template #default="{ record }">
          {{ typeLabel(record) }}
        </template>
      </Table.Column>
      <Table.Column title="状态" width="110">
        <template #default="{ record }">
          <Tag :color="lifeMeta(record.lifecycle).color">
            {{ lifeMeta(record.lifecycle).label }}
          </Tag>
        </template>
      </Table.Column>
      <Table.Column data-index="version" title="版本" width="70" />
      <Table.Column title="治理" width="100">
        <template #default="{ record }">
          <Tag :color="GOVERNANCE_META[record.governance]?.color">
            {{ GOVERNANCE_META[record.governance]?.label }}
          </Tag>
        </template>
      </Table.Column>
      <Table.Column fixed="right" title="操作" width="80">
        <template #default="{ record }">
          <Button type="link" @click="show(record)">
            {{ record.track === 'rd' ? '查看' : '编辑' }}
          </Button>
        </template>
      </Table.Column>
    </Table>

    <Drawer v-model:open="open" :title="current?.code" width="960">
      <template v-if="current">
        <SkuForm
          v-if="formGroups.length > 0"
          v-model:clearance="clearance"
          v-model:combo="combo"
          v-model:fields="fields"
          :brands="brands"
          :groups="formGroups"
          :readonly="rdReadonly"
        />
        <div v-else class="grid gap-3 md:grid-cols-2">
          <Input
            v-model:value="patch.name"
            addon-before="名称"
            :disabled="rdReadonly"
          />
          <Input
            v-model:value="patch.spec"
            addon-before="规格"
            :disabled="rdReadonly"
          />
          <Input
            v-model:value="patch.gtin"
            addon-before="GTIN"
            :disabled="rdReadonly"
          />
          <Input
            v-model:value="patch.hsCode"
            addon-before="关务归类"
            :disabled="rdReadonly"
          />
          <Input
            v-model:value="patch.channelHint"
            addon-before="渠道"
            :disabled="rdReadonly"
          />
        </div>
        <Table
          v-if="rdReadonly && supplements.length > 0"
          class="mt-4"
          :data-source="supplements"
          :pagination="false"
          row-key="id"
          size="small"
        >
          <Table.Column data-index="id" title="补充单" width="110" />
          <Table.Column data-index="paneLabel" title="页签" />
          <Table.Column data-index="title" title="内容" />
          <Table.Column data-index="status" title="状态" width="120" />
        </Table>

        <Table
          class="mt-4"
          :data-source="supplies"
          :pagination="false"
          row-key="code"
          size="small"
        >
          <Table.Column data-index="code" title="供货编码" />
          <Table.Column data-index="supplierName" title="供应商" />
          <Table.Column data-index="boxSpec" title="箱规" />
          <Table.Column data-index="quote" title="报价" />
        </Table>

        <div class="mt-4 flex flex-wrap items-center gap-3">
          <template v-if="current.track === 'rd'">
            <Select
              v-model:value="plmStatus"
              :options="
                PLM_STATUSES.map((item) => ({ label: item, value: item }))
              "
              style="width: 160px"
            />
            <Button @click="sync">同步</Button>
          </template>
          <template v-else>
            <Select
              v-model:value="life"
              :options="
                Object.entries(LIFECYCLE_META).map(([value, meta]) => ({
                  label: meta.label,
                  value,
                }))
              "
              style="width: 160px"
            />
            <Button @click="submitLife">变更状态</Button>
          </template>
          <Button v-if="rdReadonly" type="primary" @click="publish">
            发布下游
          </Button>
          <Button
            v-else
            type="primary"
            @click="formGroups.length > 0 ? submitProfile() : submitChange()"
          >
            保存
          </Button>
          <Button @click="router.push('/mdm/product/derive')">衍生</Button>
          <Button @click="router.push('/mdm/product/control')">卡控</Button>
        </div>
      </template>
    </Drawer>
  </MdmPage>
</template>
