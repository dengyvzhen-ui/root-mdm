<script lang="ts" setup>
import type { SkuPane } from '#/mdm/sku-template';
import type { ClearanceLine, ComboLine } from '#/mdm/types';

import { computed, ref, watch } from 'vue';

import { Button, FormItem, Input, Select, Table, Tag } from 'ant-design-vue';

import { paneByKey } from '#/mdm/sku-template';
import { useMdmStore } from '#/mdm/store';

const props = withDefaults(
  defineProps<{
    activeKey?: string;
    brands: Array<{ label: string; value: string }>;
    editableKeys?: string[];
    editablePanes?: string[];
    groups?: SkuPane[];
    missingKeys?: string[];
    paneMarks?: Record<string, 'done' | 'gap' | 'sync'>;
    panes?: string[];
    readonly?: boolean;
    syncKeys?: string[];
  }>(),
  {
    activeKey: '',
    editableKeys: undefined,
    editablePanes: undefined,
    groups: () => [],
    missingKeys: () => [],
    paneMarks: () => ({}),
    panes: () => [],
    readonly: false,
    syncKeys: () => [],
  },
);

const store = useMdmStore();

const fields = defineModel<Record<string, string>>('fields', {
  required: true,
});
const clearanceLines = defineModel<ClearanceLine[]>('clearance', {
  required: true,
});
const comboLines = defineModel<ComboLine[]>('combo', { required: true });

function isPane(item: SkuPane | undefined): item is SkuPane {
  return item !== undefined;
}

const visible = computed(() => {
  if (props.groups.length > 0) {
    return props.groups;
  }
  return props.panes
    .map((key) => paneByKey(key))
    .filter((item) => isPane(item));
});

const active = ref(props.activeKey || visible.value[0]?.key || '');

watch(
  [
    () => props.activeKey,
    () => visible.value.map((item) => item.key).join('|'),
  ],
  () => {
    if (
      props.activeKey &&
      visible.value.some((item) => item.key === props.activeKey)
    ) {
      active.value = props.activeKey;
      return;
    }
    if (!visible.value.some((item) => item.key === active.value)) {
      active.value = visible.value[0]?.key ?? '';
    }
  },
);

const current = computed(() =>
  visible.value.find((item) => item.key === active.value),
);

const currentHasPlm = computed(() =>
  (current.value?.fields ?? []).some((field) => field.plm),
);

function markOf(key: string) {
  return props.paneMarks[key] ?? '';
}

function fieldTag(key: string) {
  if (props.syncKeys.includes(key)) {
    return '待同步';
  }
  if (props.missingKeys.includes(key)) {
    return '未补录';
  }
  return '';
}

function fieldLocked(key: string, auto?: boolean) {
  if (key === 'skuStatus') {
    return true;
  }
  if (auto || props.readonly) {
    return true;
  }
  if (!props.editableKeys) {
    return false;
  }
  return !props.editableKeys.includes(key);
}

function paneLocked(key: string) {
  if (props.readonly) {
    return true;
  }
  if (!props.editablePanes) {
    return false;
  }
  return !props.editablePanes.includes(key);
}

function optionsOf(key: string, options: string[] = []) {
  if (key === 'brand') {
    return props.brands;
  }
  const live = store.enumOptions(key);
  if (live.length > 0) {
    return live;
  }
  return options.map((item) => ({ label: item, value: item }));
}

function addClearance() {
  clearanceLines.value = [
    ...clearanceLines.value,
    { country: '', hsCode: '', price: '', rate: '' },
  ];
}

function addCombo() {
  comboLines.value = [...comboLines.value, { qty: '1', skuCode: '' }];
}
</script>

<template>
  <div class="flex min-h-[480px] w-full gap-4">
    <div class="w-56 shrink-0 border-r pr-2">
      <button
        v-for="pane in visible"
        :key="pane.key"
        class="mb-1 flex w-full items-center justify-between gap-2 rounded px-3 py-2 text-left text-sm"
        :class="
          active === pane.key
            ? 'bg-primary/10 font-medium text-primary'
            : 'hover:bg-accent'
        "
        type="button"
        @click="active = pane.key"
      >
        <span>{{ pane.label }}</span>
        <Tag v-if="markOf(pane.key) === 'gap'" color="red">待补录</Tag>
        <Tag v-else-if="markOf(pane.key) === 'sync'" color="orange">待同步</Tag>
        <Tag v-else-if="markOf(pane.key) === 'done'" color="green">已齐</Tag>
      </button>
    </div>
    <div class="min-w-0 flex-1">
      <template v-if="current?.table === 'clearance'">
        <Button
          v-if="!paneLocked(current?.key ?? '')"
          class="mb-3"
          @click="addClearance"
        >
          添加行
        </Button>
        <Table
          :data-source="clearanceLines"
          :pagination="false"
          row-key="hsCode"
          size="small"
        >
          <Table.Column title="清关编码">
            <template #default="{ record }">
              <Input
                v-model:value="record.hsCode"
                :disabled="paneLocked(current?.key ?? '')"
              />
            </template>
          </Table.Column>
          <Table.Column title="清关税率">
            <template #default="{ record }">
              <Input
                v-model:value="record.rate"
                :disabled="paneLocked(current?.key ?? '')"
              />
            </template>
          </Table.Column>
          <Table.Column title="申报单价">
            <template #default="{ record }">
              <Input
                v-model:value="record.price"
                :disabled="paneLocked(current?.key ?? '')"
              />
            </template>
          </Table.Column>
          <Table.Column title="适用国家">
            <template #default="{ record }">
              <Input
                v-model:value="record.country"
                :disabled="paneLocked(current?.key ?? '')"
              />
            </template>
          </Table.Column>
          <Table.Column title="操作" width="80">
            <template #default="{ index }">
              <Button
                v-if="!paneLocked(current?.key ?? '')"
                danger
                type="link"
                @click="clearanceLines.splice(index, 1)"
              >
                删除
              </Button>
            </template>
          </Table.Column>
        </Table>
      </template>
      <template v-else-if="current?.table === 'combo'">
        <Button
          v-if="!paneLocked(current?.key ?? '')"
          class="mb-3"
          @click="addCombo"
        >
          添加子商品
        </Button>
        <Table :data-source="comboLines" :pagination="false" size="small">
          <Table.Column title="序号" width="70">
            <template #default="{ index }">{{ index + 1 }}</template>
          </Table.Column>
          <Table.Column title="子商品SKU">
            <template #default="{ record }">
              <Input
                v-model:value="record.skuCode"
                :disabled="paneLocked(current?.key ?? '')"
              />
            </template>
          </Table.Column>
          <Table.Column title="数量" width="120">
            <template #default="{ record }">
              <Input
                v-model:value="record.qty"
                :disabled="paneLocked(current?.key ?? '')"
              />
            </template>
          </Table.Column>
          <Table.Column title="操作" width="80">
            <template #default="{ index }">
              <Button
                v-if="!paneLocked(current?.key ?? '')"
                danger
                type="link"
                @click="comboLines.splice(index, 1)"
              >
                删除
              </Button>
            </template>
          </Table.Column>
        </Table>
      </template>
      <div v-else>
        <div
          v-if="currentHasPlm"
          class="mb-3 rounded border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-700"
        >
          带「PLM」标记的箱规只在 PLM 定义。如有变化，在 PLM
          源头变更后同步，不在收货或实施环节反写。
        </div>
        <div class="grid gap-x-6 md:grid-cols-2">
          <FormItem
            v-for="field in current?.fields ?? []"
            :key="field.key"
            :required="field.required"
          >
            <template #label>
              <span>
                {{ field.label }}
                <Tag v-if="field.plm" class="ml-1" color="blue">PLM</Tag>
                <Tag v-if="fieldTag(field.key) === '待同步'" color="orange">
                  待同步
                </Tag>
                <Tag v-else-if="fieldTag(field.key) === '未补录'" color="red">
                  未补录
                </Tag>
              </span>
            </template>
            <Select
              v-if="field.kind === 'select' || field.key === 'brand'"
              v-model:value="fields[field.key]"
              allow-clear
              :disabled="fieldLocked(field.key, field.auto)"
              :options="optionsOf(field.key, field.options)"
              style="width: 100%"
            />
            <Input
              v-else
              v-model:value="fields[field.key]"
              :addon-after="field.unit"
              :disabled="fieldLocked(field.key, field.auto)"
              :placeholder="field.auto ? '保存后自动生成' : ''"
            />
          </FormItem>
        </div>
      </div>
    </div>
  </div>
</template>
