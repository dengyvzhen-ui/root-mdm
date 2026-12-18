<script lang="ts" setup>
import type { FieldDef, FieldValueType } from '#/mdm/types';

import { computed, reactive, ref } from 'vue';

import {
  Button,
  FormItem,
  Input,
  message,
  Modal,
  Popconfirm,
  Select,
  Table,
  Tag,
} from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const { onPage, pager, resetPage } = usePager(12);
const open = ref(false);
const isNew = ref(true);
const form = reactive({
  code: '',
  elementCodes: [] as string[],
  fieldType: 'text' as FieldValueType,
  flex1: '',
  flex2: '',
  flex3: '',
  flex4: '',
  flex5: '',
  kind: 'element' as 'element' | 'project',
  name: '',
});

const kindOptions = computed(() => store.enumOptions('fieldKind'));
const typeOptions = computed(() => store.enumOptions('fieldType'));

const rows = computed(() =>
  [...store.db.fieldDefs].toSorted((a, b) => {
    if (a.kind === b.kind) {
      return a.name.localeCompare(b.name, 'zh');
    }
    return a.kind === 'project' ? -1 : 1;
  }),
);

const viewRows = computed(() =>
  rows.value.map((item) => ({
    code: item.code,
    createdAt: item.createdAt,
    createdAtText: store.fmt(item.createdAt),
    createdBy: item.createdBy,
    fieldType: item.fieldType,
    fieldTypeText: fieldTypeText(item.fieldType),
    flex1: item.flex1,
    flex2: item.flex2,
    flex3: item.flex3,
    flex4: item.flex4,
    flex5: item.flex5,
    kind: item.kind,
    kindText: item.kind === 'project' ? '字段项目' : '字段要素',
    name: item.name,
    updatedAt: item.updatedAt,
    updatedBy: item.updatedBy,
  })),
);

const queryColumns = [
  { key: 'name', label: '字段要素' },
  { key: 'fieldTypeText', label: '字段类型' },
  { key: 'kindText', label: '所属类型' },
  { key: 'createdBy', label: '创建者' },
  { key: 'createdAtText', label: '创建日期' },
  { key: 'updatedBy', label: '更新者' },
  { key: 'flex1', label: '弹性字段1' },
  { key: 'flex2', label: '弹性字段2' },
  { key: 'flex3', label: '弹性字段3' },
  { key: 'flex4', label: '弹性字段4' },
  { key: 'flex5', label: '弹性字段5' },
];

const elementOptions = computed(() =>
  store.db.fieldDefs
    .filter((item) => item.kind === 'element' && item.code !== form.code)
    .map((item) => ({ label: item.name, value: item.code })),
);

function openCreate() {
  isNew.value = true;
  form.code = '';
  form.name = '';
  form.kind = 'element';
  form.fieldType = 'text';
  form.elementCodes = [];
  form.flex1 = '';
  form.flex2 = '';
  form.flex3 = '';
  form.flex4 = '';
  form.flex5 = '';
  open.value = true;
}

function openByCode(code: string) {
  const record = store.db.fieldDefs.find((item) => item.code === code);
  if (record) {
    openEdit(record);
  }
}

function openEdit(record: FieldDef) {
  isNew.value = false;
  form.code = record.code;
  form.name = record.name;
  form.kind = record.kind;
  form.fieldType = record.fieldType || 'text';
  form.elementCodes = [...record.elementCodes];
  form.flex1 = record.flex1 || '';
  form.flex2 = record.flex2 || '';
  form.flex3 = record.flex3 || '';
  form.flex4 = record.flex4 || '';
  form.flex5 = record.flex5 || '';
  open.value = true;
}

function save() {
  const result = store.saveFieldDef({
    code: form.code,
    elementCodes: form.kind === 'project' ? form.elementCodes : [],
    fieldType: form.fieldType,
    flex1: form.flex1,
    flex2: form.flex2,
    flex3: form.flex3,
    flex4: form.flex4,
    flex5: form.flex5,
    isNew: isNew.value,
    kind: form.kind,
    name: form.name,
  });
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  open.value = false;
  message.success(result.message);
}

function fieldTypeText(value: string) {
  return store.enumLabel('fieldType', value, '文本');
}

function remove(code: string) {
  const result = store.removeFieldDef(code);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}
</script>

<template>
  <MdmPage title="字段要素项目配置">
    <Button class="mb-3" type="primary" @click="openCreate"> 添加 </Button>
    <MdmQuery :columns="queryColumns" :reset-page="resetPage" :rows="viewRows">
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="code"
          :scroll="{ x: 1680 }"
          @change="onPage"
        >
          <Table.Column
            data-index="name"
            fixed="left"
            title="字段要素"
            width="160"
          />
          <Table.Column title="字段类型" width="100">
            <template #default="{ record }">
              {{ fieldTypeText(record.fieldType) }}
            </template>
          </Table.Column>
          <Table.Column title="所属类型" width="110">
            <template #default="{ record }">
              <Tag :color="record.kind === 'project' ? 'blue' : 'default'">
                {{ record.kind === 'project' ? '字段项目' : '字段要素' }}
              </Tag>
            </template>
          </Table.Column>
          <Table.Column data-index="createdBy" title="创建者" width="100" />
          <Table.Column title="创建日期" width="150">
            <template #default="{ record }">
              {{ store.fmt(record.createdAt) }}
            </template>
          </Table.Column>
          <Table.Column data-index="updatedBy" title="更新者" width="100" />
          <Table.Column title="更新日期" width="150">
            <template #default="{ record }">
              {{ store.fmt(record.updatedAt) }}
            </template>
          </Table.Column>
          <Table.Column data-index="flex1" title="弹性字段1" width="160" />
          <Table.Column data-index="flex2" title="弹性字段2" width="120" />
          <Table.Column data-index="flex3" title="弹性字段3" width="120" />
          <Table.Column data-index="flex4" title="弹性字段4" width="120" />
          <Table.Column data-index="flex5" title="弹性字段5" width="120" />
          <Table.Column fixed="right" title="操作" width="140">
            <template #default="{ record }">
              <Button type="link" @click="openByCode(record.code)">
                编辑
              </Button>
              <Popconfirm title="删除该字段？" @confirm="remove(record.code)">
                <Button danger type="link"> 删除 </Button>
              </Popconfirm>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>
    <Modal
      v-model:open="open"
      :title="isNew ? '添加字段' : '编辑字段'"
      @ok="save"
    >
      <FormItem label="字段要素" required>
        <Input v-model:value="form.name" />
      </FormItem>
      <FormItem label="字段类型" required>
        <Select
          v-model:value="form.fieldType"
          :options="typeOptions"
          style="width: 100%"
        />
      </FormItem>
      <FormItem label="所属类型" required>
        <Select
          v-model:value="form.kind"
          :options="kindOptions"
          style="width: 100%"
        />
      </FormItem>
      <FormItem v-if="form.kind === 'project'" label="下级要素">
        <Select
          v-model:value="form.elementCodes"
          mode="multiple"
          option-filter-prop="label"
          :options="elementOptions"
          show-search
          style="width: 100%"
        />
      </FormItem>
      <FormItem label="弹性字段1">
        <Input
          v-model:value="form.flex1"
          placeholder="填写供货信息，表示该要素属于供货"
        />
      </FormItem>
      <FormItem label="弹性字段2">
        <Input v-model:value="form.flex2" />
      </FormItem>
      <FormItem label="弹性字段3">
        <Input v-model:value="form.flex3" />
      </FormItem>
      <FormItem label="弹性字段4">
        <Input v-model:value="form.flex4" />
      </FormItem>
      <FormItem label="弹性字段5">
        <Input v-model:value="form.flex5" />
      </FormItem>
    </Modal>
  </MdmPage>
</template>
