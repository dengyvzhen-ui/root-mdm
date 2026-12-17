<script lang="ts" setup>
import type { SkuPane } from '#/mdm/sku-template';
import type { ClearanceLine, ComboLine } from '#/mdm/types';

import { computed, ref, watch } from 'vue';

import { Button, FormItem, Input, Select, Table, Tag } from 'ant-design-vue';

import { paneByKey } from '#/mdm/sku-template';

const props = withDefaults(
  defineProps<{
    brands: Array<{ label: string; value: string }>;
    groups?: SkuPane[];
    panes?: string[];
    readonly?: boolean;
  }>(),
  {
    groups: () => [],
    panes: () => [],
    readonly: false,
  },
);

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

const active = ref(visible.value[0]?.key ?? '');

watch(
  () => visible.value.map((item) => item.key).join('|'),
  () => {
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

function optionsOf(key: string, options: string[] = []) {
  if (key === 'brand') {
    return props.brands;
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
  <div class="flex min-h-[480px] gap-4">
    <div class="w-44 shrink-0 border-r pr-2">
      <button
        v-for="pane in visible"
        :key="pane.key"
        class="mb-1 block w-full rounded px-3 py-2 text-left text-sm"
        :class="
          active === pane.key
            ? 'bg-primary/10 font-medium text-primary'
            : 'hover:bg-accent'
        "
        type="button"
        @click="active = pane.key"
      >
        {{ pane.label }}
      </button>
    </div>
    <div class="min-w-0 flex-1">
      <template v-if="current?.table === 'clearance'">
        <Button v-if="!readonly" class="mb-3" @click="addClearance">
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
              <Input v-model:value="record.hsCode" :disabled="readonly" />
            </template>
          </Table.Column>
          <Table.Column title="清关税率">
            <template #default="{ record }">
              <Input v-model:value="record.rate" :disabled="readonly" />
            </template>
          </Table.Column>
          <Table.Column title="申报单价">
            <template #default="{ record }">
              <Input v-model:value="record.price" :disabled="readonly" />
            </template>
          </Table.Column>
          <Table.Column title="适用国家">
            <template #default="{ record }">
              <Input v-model:value="record.country" :disabled="readonly" />
            </template>
          </Table.Column>
          <Table.Column title="操作" width="80">
            <template #default="{ index }">
              <Button
                v-if="!readonly"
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
        <Button v-if="!readonly" class="mb-3" @click="addCombo">
          添加子商品
        </Button>
        <Table :data-source="comboLines" :pagination="false" size="small">
          <Table.Column title="序号" width="70">
            <template #default="{ index }">{{ index + 1 }}</template>
          </Table.Column>
          <Table.Column title="子商品SKU">
            <template #default="{ record }">
              <Input v-model:value="record.skuCode" :disabled="readonly" />
            </template>
          </Table.Column>
          <Table.Column title="数量" width="120">
            <template #default="{ record }">
              <Input v-model:value="record.qty" :disabled="readonly" />
            </template>
          </Table.Column>
          <Table.Column title="操作" width="80">
            <template #default="{ index }">
              <Button
                v-if="!readonly"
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
              </span>
            </template>
            <Select
              v-if="field.kind === 'select' || field.key === 'brand'"
              v-model:value="fields[field.key]"
              allow-clear
              :disabled="readonly"
              :options="optionsOf(field.key, field.options)"
              style="width: 100%"
            />
            <Input
              v-else
              v-model:value="fields[field.key]"
              :addon-after="field.unit"
              :disabled="readonly || field.auto"
              :placeholder="field.auto ? '保存后自动生成' : ''"
            />
          </FormItem>
        </div>
      </div>
    </div>
  </div>
</template>
