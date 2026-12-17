<script lang="ts" setup>
import type { CodeRule } from '#/mdm/types';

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
const keyword = ref('');
const source = ref<string | undefined>(undefined);
const open = ref(false);
const isNew = ref(true);
const form = reactive({
  code: '',
  example: '',
  name: '',
  pattern: '',
  remark: '',
});

const sourceOptions = [
  { label: '产研同步', value: 'rd' },
  { label: '非产研', value: 'non_rd' },
];

const rows = computed(() =>
  store.db.codeRules.filter((item) => {
    if (source.value && item.source !== source.value) {
      return false;
    }
    const text =
      `${item.code}${item.name}${item.pattern}${item.example}`.toLowerCase();
    return text.includes(keyword.value.trim().toLowerCase());
  }),
);

function openCreate() {
  isNew.value = true;
  form.code = '';
  form.name = '';
  form.pattern = 'NRD-{L3}-{SEQ}';
  form.example = '';
  form.remark = '';
  open.value = true;
}

function openEdit(record: CodeRule) {
  if (record.source === 'rd') {
    return;
  }
  isNew.value = false;
  form.code = record.code;
  form.name = record.name;
  form.pattern = record.pattern;
  form.example = record.example;
  form.remark = record.remark;
  open.value = true;
}

function save() {
  const result = store.saveCodeRule({
    code: form.code,
    example: form.example,
    isNew: isNew.value,
    name: form.name,
    pattern: form.pattern,
    remark: form.remark,
  });
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  open.value = false;
  message.success(result.message);
}

function remove(record: CodeRule) {
  const result = store.removeCodeRule(record.code);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}
</script>

<template>
  <MdmPage title="编码规则">
    <div class="mb-3 flex flex-wrap items-center gap-3">
      <Input
        v-model:value="keyword"
        allow-clear
        placeholder="查询名称、编号、规则"
        style="width: 260px"
      />
      <Select
        v-model:value="source"
        allow-clear
        :options="sourceOptions"
        placeholder="来源"
        style="width: 140px"
      />
      <Button type="primary" @click="openCreate">添加非产研规则</Button>
    </div>
    <Table :data-source="rows" :pagination="false" row-key="code">
      <Table.Column data-index="code" title="编号" width="120" />
      <Table.Column data-index="name" title="名称" width="140" />
      <Table.Column title="来源" width="110">
        <template #default="{ record }">
          <Tag :color="record.source === 'rd' ? 'blue' : 'green'">
            {{ record.source === 'rd' ? '产研同步' : '非产研' }}
          </Tag>
        </template>
      </Table.Column>
      <Table.Column data-index="pattern" title="规则" width="180" />
      <Table.Column data-index="example" title="示例" width="160" />
      <Table.Column data-index="remark" title="说明" />
      <Table.Column title="操作" width="140">
        <template #default="{ record }">
          <template v-if="record.source === 'non_rd'">
            <Button type="link" @click="openEdit(record)">编辑</Button>
            <Popconfirm title="删除该规则？" @confirm="remove(record)">
              <Button danger type="link">删除</Button>
            </Popconfirm>
          </template>
        </template>
      </Table.Column>
    </Table>
    <Modal
      v-model:open="open"
      :title="isNew ? '添加编码规则' : '编辑编码规则'"
      @ok="save"
    >
      <FormItem label="编号" required>
        <Input v-model:value="form.code" :disabled="!isNew" />
      </FormItem>
      <FormItem label="名称" required>
        <Input v-model:value="form.name" />
      </FormItem>
      <FormItem label="规则" required>
        <Input v-model:value="form.pattern" />
      </FormItem>
      <FormItem label="示例">
        <Input v-model:value="form.example" />
      </FormItem>
      <FormItem label="说明">
        <Input v-model:value="form.remark" />
      </FormItem>
    </Modal>
  </MdmPage>
</template>
