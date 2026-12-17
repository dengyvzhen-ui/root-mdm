<script lang="ts" setup>
import type { FieldDef } from '#/mdm/types';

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

const store = useMdmStore();
const open = ref(false);
const isNew = ref(true);
const form = reactive({
  code: '',
  elementCodes: [] as string[],
  kind: 'element' as 'element' | 'project',
  name: '',
});

const kindOptions = [
  { label: '字段要素', value: 'element' },
  { label: '字段项目', value: 'project' },
];

const rows = computed(() =>
  [...store.db.fieldDefs].toSorted((a, b) => {
    if (a.kind === b.kind) {
      return a.name.localeCompare(b.name, 'zh');
    }
    return a.kind === 'project' ? -1 : 1;
  }),
);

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
  form.elementCodes = [];
  open.value = true;
}

function openEdit(record: FieldDef) {
  isNew.value = false;
  form.code = record.code;
  form.name = record.name;
  form.kind = record.kind;
  form.elementCodes = [...record.elementCodes];
  open.value = true;
}

function save() {
  const result = store.saveFieldDef({
    code: form.code,
    elementCodes: form.kind === 'project' ? form.elementCodes : [],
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
    <Button class="mb-3" type="primary" @click="openCreate">添加</Button>
    <Table :data-source="rows" :pagination="{ pageSize: 12 }" row-key="code">
      <Table.Column data-index="name" title="字段要素" />
      <Table.Column title="所属类型" width="120">
        <template #default="{ record }">
          <Tag :color="record.kind === 'project' ? 'blue' : 'default'">
            {{ record.kind === 'project' ? '字段项目' : '字段要素' }}
          </Tag>
        </template>
      </Table.Column>
      <Table.Column title="操作" width="140">
        <template #default="{ record }">
          <Button type="link" @click="openEdit(record)">编辑</Button>
          <Popconfirm title="删除该字段？" @confirm="remove(record.code)">
            <Button danger type="link">删除</Button>
          </Popconfirm>
        </template>
      </Table.Column>
    </Table>
    <Modal
      v-model:open="open"
      :title="isNew ? '添加字段' : '编辑字段'"
      @ok="save"
    >
      <FormItem label="字段要素" required>
        <Input v-model:value="form.name" />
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
    </Modal>
  </MdmPage>
</template>
