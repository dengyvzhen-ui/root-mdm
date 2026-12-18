<script lang="ts" setup>
import type { EnumItem } from '#/mdm/types';

import { computed, reactive, ref, watch } from 'vue';

import {
  Button,
  Input,
  message,
  Popconfirm,
  Space,
  Switch,
  Table,
  Tag,
} from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const currentCode = ref('');
const groupDraft = reactive({ code: '', name: '' });
const itemDraft = reactive({ label: '', value: '' });

const groups = computed(() =>
  Array.isArray(store.db.enums) ? store.db.enums : [],
);

const current = computed(() =>
  groups.value.find((item) => item.code === currentCode.value),
);

const items = computed(() =>
  Array.isArray(current.value?.items) ? current.value.items : [],
);

watch(
  groups,
  (list) => {
    if (list.some((item) => item.code === currentCode.value)) {
      return;
    }
    currentCode.value = list[0]?.code ?? '';
  },
  { immediate: true },
);

function pick(code: string) {
  currentCode.value = code;
}

function addGroup() {
  const result = store.saveEnumGroup({
    code: groupDraft.code,
    isNew: true,
    name: groupDraft.name,
  });
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  currentCode.value = groupDraft.code.trim();
  groupDraft.code = '';
  groupDraft.name = '';
  message.success(result.message);
}

function removeGroup(code: string) {
  const result = store.removeEnumGroup(code);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function addItem() {
  const result = store.saveEnumItem({
    enabled: true,
    groupCode: currentCode.value,
    isNew: true,
    label: itemDraft.label,
    value: itemDraft.value,
  });
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  itemDraft.label = '';
  itemDraft.value = '';
  message.success(result.message);
}

function saveItem(record: EnumItem, label: string, enabled: boolean) {
  const result = store.saveEnumItem({
    enabled,
    groupCode: currentCode.value,
    isNew: false,
    label,
    value: record.value,
  });
  if (!result.ok) {
    message.error(result.message);
  }
}

function labelFrom(event: Event) {
  const target = event.target;
  if (target instanceof HTMLInputElement) {
    return target.value;
  }
  return '';
}

function rename(record: EnumItem, event: Event) {
  const label = labelFrom(event);
  if (!label || label === record.label) {
    return;
  }
  saveItem(record, label, record.enabled);
}

function toggle(record: EnumItem, enabled: boolean) {
  saveItem(record, record.label, enabled);
}

function removeItem(value: string) {
  const result = store.removeEnumItem(currentCode.value, value);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}
</script>

<template>
  <MdmPage title="全局枚举">
    <div class="mb-3 flex flex-wrap items-center gap-2">
      <Input
        v-model:value="groupDraft.code"
        placeholder="枚举编码"
        style="width: 160px"
      />
      <Input
        v-model:value="groupDraft.name"
        placeholder="枚举名称"
        style="width: 180px"
      />
      <Button type="primary" @click="addGroup">新增枚举</Button>
    </div>
    <div class="flex flex-wrap gap-4">
      <Table
        class="min-w-[360px] flex-1"
        :data-source="groups"
        :pagination="false"
        row-key="code"
        size="small"
      >
        <Table.Column title="" width="72">
          <template #default="{ record }">
            <Tag v-if="record.code === currentCode" color="blue">当前</Tag>
          </template>
        </Table.Column>
        <Table.Column data-index="name" title="名称" />
        <Table.Column data-index="code" title="编码" />
        <Table.Column title="操作" width="120">
          <template #default="{ record }">
            <Space :size="0">
              <Button type="link" @click="pick(record.code)">配置</Button>
              <Popconfirm
                v-if="!record.builtin"
                title="删除该枚举？"
                @confirm="removeGroup(record.code)"
              >
                <Button danger type="link">删除</Button>
              </Popconfirm>
            </Space>
          </template>
        </Table.Column>
      </Table>
      <div class="min-w-[420px] flex-1">
        <div class="mb-3 text-sm font-medium">
          {{ current?.name || '取值' }}
        </div>
        <div class="mb-3 flex flex-wrap items-center gap-2">
          <Input
            v-model:value="itemDraft.value"
            placeholder="取值"
            style="width: 140px"
          />
          <Input
            v-model:value="itemDraft.label"
            placeholder="显示名称"
            style="width: 160px"
          />
          <Button :disabled="!current" type="primary" @click="addItem">
            新增取值
          </Button>
        </div>
        <Table
          :data-source="items"
          :pagination="false"
          row-key="value"
          size="small"
        >
          <Table.Column data-index="value" title="取值" width="140" />
          <Table.Column title="显示名称">
            <template #default="{ record }">
              <Input
                :value="record.label"
                @blur="(event) => rename(record, event)"
              />
            </template>
          </Table.Column>
          <Table.Column title="启用" width="80">
            <template #default="{ record }">
              <Switch
                :checked="record.enabled"
                @change="(value) => toggle(record, Boolean(value))"
              />
            </template>
          </Table.Column>
          <Table.Column title="操作" width="80">
            <template #default="{ record }">
              <Popconfirm
                title="删除该取值？"
                @confirm="removeItem(record.value)"
              >
                <Button danger type="link">删除</Button>
              </Popconfirm>
            </template>
          </Table.Column>
        </Table>
      </div>
    </div>
  </MdmPage>
</template>
