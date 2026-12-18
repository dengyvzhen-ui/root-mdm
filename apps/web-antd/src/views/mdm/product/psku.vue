<script lang="ts" setup>
import type {
  ClearanceLine,
  ComboLine,
  Lifecycle,
  ProductSku,
} from '#/mdm/types';

import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';

import { Button, Input, message, Select, Table, Tag } from 'ant-design-vue';

import { GOVERNANCE_META, LIFECYCLE_META } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import ContentDrawer from '../components/ContentDrawer.vue';
import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';
import SkuForm from './sku-form.vue';

function lifeMeta(lifecycle: string) {
  return LIFECYCLE_META[lifecycle as Lifecycle];
}

const store = useMdmStore();
const router = useRouter();
const { onPage, pager, resetPage } = usePager(8);
const selected = ref<string[]>([]);
const open = ref(false);
const current = ref<null | ProductSku>(null);
const plmStatus = ref('设计中');
const life = ref('');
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
  store.db.productSkus.map((item) => ({
    code: item.code,
    governance: GOVERNANCE_META[item.governance]?.label ?? item.governance,
    governanceColor: GOVERNANCE_META[item.governance]?.color ?? 'default',
    life: statusText(item),
    lifeColor: lifeMeta(item.lifecycle)?.color ?? 'default',
    name: item.name,
    typeName: typeLabel(item),
    version: String(item.version),
  })),
);

const queryColumns = [
  { key: 'code', label: 'SKU' },
  { key: 'name', label: '名称' },
  { key: 'typeName', label: '类型' },
  { key: 'life', label: '状态' },
  { key: 'version', label: '版本' },
  { key: 'governance', label: '治理' },
];

const supplies = computed(() =>
  store.db.supplySkus.filter(
    (item) => item.productSkuCode === current.value?.code,
  ),
);

const brands = computed(() =>
  store.db.brands.map((item) => ({ label: item.name, value: item.code })),
);

function statusText(item: ProductSku) {
  const code = item.profile?.statusCode || item.lifecycle;
  const centers = Array.isArray(store.db.centerLifecycles)
    ? store.db.centerLifecycles
    : [];
  const center = centers.find((row) => row.code === code);
  if (center) {
    return center.name;
  }
  return lifeMeta(item.lifecycle)?.label ?? code;
}

const nextOptions = computed(() => {
  if (!current.value) {
    return [];
  }
  const from = current.value.profile?.statusCode || current.value.lifecycle;
  return store.nextStatusOptions('sku', from);
});

const plmOptions = computed(() => store.enumOptions('plmStatus'));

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

const manualPublish = computed(() => store.db.publishPolicy?.manual !== false);

const formGroups = computed(() =>
  current.value ? store.skuPanes(current.value.code) : [],
);

const gaps = computed(() =>
  current.value ? store.supplementGaps(current.value.code) : [],
);

const supplementGaps = computed(() =>
  gaps.value.filter((item) => item.supplement),
);

const ownSupplementGaps = computed(() =>
  supplementGaps.value.filter((item) => {
    const code = current.value?.code;
    if (!code) {
      return false;
    }
    return store.canFillPane(code, item.key);
  }),
);

const missingKeys = computed(() =>
  ownSupplementGaps.value.flatMap((item) => item.missingKeys),
);

const syncKeys = computed(() =>
  gaps.value
    .filter((item) => !item.supplement)
    .flatMap((item) => item.missingKeys),
);

const paneMarks = computed(() => {
  const marks: Record<string, 'done' | 'gap' | 'sync'> = {};
  for (const pane of formGroups.value) {
    const gap = gaps.value.find((item) => item.key === pane.key);
    if (!gap) {
      marks[pane.key] = 'done';
    } else if (gap.supplement) {
      const code = current.value?.code;
      if (code && store.canFillPane(code, pane.key)) {
        marks[pane.key] = 'gap';
      }
    } else {
      marks[pane.key] = 'sync';
    }
  }
  return marks;
});

function showCode(code: string) {
  const record = store.db.productSkus.find((item) => item.code === code);
  if (!record) {
    return;
  }
  show(record);
}

function show(record: ProductSku) {
  current.value = record;
  plmStatus.value = record.plmStatus || '设计中';
  const from = record.profile?.statusCode || record.lifecycle;
  const next = store.nextStatusOptions('sku', from);
  life.value = next[0]?.value ?? '';
  patch.name = record.name;
  patch.spec = record.spec;
  patch.gtin = record.gtin;
  patch.hsCode = record.hsCode;
  patch.channelHint = record.channelHint;
  const profile: Record<string, string> = { ...record.profile };
  for (const pane of store.skuPanes(record.code)) {
    for (const field of pane.fields) {
      if (profile[field.key] === undefined) {
        profile[field.key] = '';
      }
    }
  }
  profile.skuCode = record.code;
  profile.skuNameCn = profile.skuNameCn || record.name;
  fields.value = profile;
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

function onSelect(keys: unknown) {
  selected.value = Array.isArray(keys) ? keys.map(String) : [];
}

function publishBatch() {
  const result = store.publishSkus(selected.value);
  if (!result.ok) {
    message.warning(result.message);
    return;
  }
  message.success(result.message);
  selected.value = [];
}

function goFill(paneKey: string) {
  if (!current.value) {
    return;
  }
  const result = store.ensurePaneSupplement(current.value.code, paneKey);
  if (!result.ok || !result.id) {
    message.error(result.message);
    return;
  }
  router.push({ path: '/mdm/ticket/list', query: { id: result.id } });
}

const rdReadonly = computed(() => current.value?.track === 'rd');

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
  if (result.id) {
    return;
  }
  const from = current.value.profile?.statusCode || current.value.lifecycle;
  const next = store.nextStatusOptions('sku', from);
  life.value = next[0]?.value ?? '';
}
</script>

<template>
  <MdmPage title="SKU 列表">
    <div v-if="manualPublish" class="mb-3">
      <Button
        :disabled="selected.length === 0"
        type="primary"
        @click="publishBatch"
      >
        批量发布
      </Button>
    </div>
    <MdmQuery :columns="queryColumns" :reset-page="resetPage" :rows="rows">
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="code"
          :row-selection="
            manualPublish
              ? { onChange: onSelect, selectedRowKeys: selected }
              : undefined
          "
          :scroll="{ x: 1100 }"
          @change="onPage"
        >
          <Table.Column
            data-index="code"
            fixed="left"
            title="SKU"
            width="170"
          />
          <Table.Column data-index="name" title="名称" width="220" />
          <Table.Column data-index="typeName" title="类型" width="220" />
          <Table.Column title="状态" width="110">
            <template #default="{ record }">
              <Tag :color="record.lifeColor">{{ record.life }}</Tag>
            </template>
          </Table.Column>
          <Table.Column data-index="version" title="版本" width="70" />
          <Table.Column title="治理" width="100">
            <template #default="{ record }">
              <Tag :color="record.governanceColor">{{ record.governance }}</Tag>
            </template>
          </Table.Column>
          <Table.Column fixed="right" title="操作" width="80">
            <template #default="{ record }">
              <Button type="link" @click="showCode(record.code)">查看</Button>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>

    <ContentDrawer v-model:open="open" :title="current?.code">
      <template v-if="current">
        <div
          v-if="ownSupplementGaps.length > 0"
          class="mb-4 rounded border p-3"
        >
          <div
            v-for="gap in ownSupplementGaps"
            :key="gap.key"
            class="mt-2 flex items-center justify-between gap-3"
          >
            <span>
              {{ gap.label }}
              <template v-if="gap.missingKeys.length > 0">
                · {{ gap.missingKeys.length }} 项未填
              </template>
            </span>
            <Button
              v-if="store.canViewSupplement()"
              type="link"
              @click="goFill(gap.key)"
            >
              去补录
            </Button>
            <span v-else>无补录权限</span>
          </div>
        </div>
        <SkuForm
          v-if="formGroups.length > 0"
          v-model:clearance="clearance"
          v-model:combo="combo"
          v-model:fields="fields"
          :brands="brands"
          :groups="formGroups"
          :missing-keys="missingKeys"
          :pane-marks="paneMarks"
          readonly
          :sync-keys="syncKeys"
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
          <Select
            v-model:value="life"
            :options="nextOptions"
            placeholder="下一状态"
            style="width: 160px"
          />
          <Button @click="submitLife">流转</Button>
          <template v-if="current.track === 'rd'">
            <Select
              v-model:value="plmStatus"
              :options="plmOptions"
              style="width: 160px"
            />
            <Button @click="sync">同步</Button>
          </template>
          <Button
            v-if="manualPublish"
            :disabled="supplementGaps.length > 0"
            type="primary"
            @click="publish"
          >
            发布下游
          </Button>
          <Button @click="router.push('/mdm/product/derive')">衍生</Button>
          <Button @click="router.push('/mdm/product/control')">卡控</Button>
        </div>
      </template>
    </ContentDrawer>
  </MdmPage>
</template>
