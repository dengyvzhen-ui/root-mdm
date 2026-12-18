<script lang="ts" setup>
import type { BasicKind, BasicScope } from '#/mdm/types';

import { computed, reactive, ref } from 'vue';

import {
  Button,
  Checkbox,
  Input,
  message,
  Select,
  Switch,
  Table,
} from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const tagPage = usePager();
const bindPage = usePager();
const form = reactive({
  kind: 'category' as BasicKind,
  scope: 'product' as BasicScope,
  tagCodes: [] as string[],
  targetCode: '',
});
const scopeOptions = computed(() => store.enumOptions('tagScope'));
const kindOptions = computed(() => store.enumOptions('tagKind'));

const tagColumns = [
  { key: 'name', label: '标签' },
  { key: 'code', label: '编码' },
  { key: 'projectText', label: '字段项目' },
  { key: 'enabledText', label: '启用' },
];
const assignCode = ref('');
const assignProjects = ref<string[]>([]);

const bindColumns = [
  { key: 'scopeText', label: '范围' },
  { key: 'kindText', label: '对象' },
  { key: 'targetName', label: '名称' },
  { key: 'tags', label: '标签' },
];

const projectOptions = computed(() =>
  store.db.fieldDefs
    .filter((item) => item.kind === 'project')
    .map((item) => ({ label: item.name, value: item.code })),
);

const tagOptionsForAssign = computed(() =>
  store.db.tagDefs.map((item) => ({ label: item.name, value: item.code })),
);

function projectText(codes: string[] | undefined) {
  return (codes ?? [])
    .map(
      (code) =>
        store.db.fieldDefs.find((item) => item.code === code)?.name ?? code,
    )
    .join('、');
}

const tagRows = computed(() =>
  store.db.tagDefs.map((item) => ({
    ...item,
    enabledText: item.enabled ? '是' : '否',
    projectText: projectText(item.projectCodes),
  })),
);

const targets = computed(() =>
  store.db.basicNodes
    .filter((item) => item.scope === form.scope && item.kind === form.kind)
    .map((item) => ({ label: item.name, value: item.code })),
);

const tagOptions = computed(() =>
  store.db.tagDefs
    .filter((item) => item.enabled)
    .map((item) => ({ label: item.name, value: item.code })),
);

const bindRows = computed(() =>
  store.db.tagBinds.map((item) => {
    const node = store.db.basicNodes.find(
      (row) =>
        row.code === item.targetCode &&
        row.scope === item.scope &&
        row.kind === item.kind,
    );
    const tags = item.tagCodes
      .map(
        (code) =>
          store.db.tagDefs.find((tag) => tag.code === code)?.name ?? code,
      )
      .join('、');
    return {
      id: item.id,
      kindText: store.enumLabel('tagKind', item.kind, item.kind),
      scopeText: store.enumLabel('tagScope', item.scope, item.scope),
      tags,
      targetName: node?.name ?? item.targetCode,
    };
  }),
);

function addTag() {
  const result = store.saveTag({ code: '', enabled: true, name: '新标签' });
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function saveTag(record: { code: string; enabled: boolean; name: string }) {
  const result = store.saveTag(record);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function removeTag(code: string) {
  message.success(store.removeTag(code).message);
}

function onAssignTag(value: unknown) {
  const code = typeof value === 'string' ? value : '';
  assignCode.value = code;
  const tag = store.db.tagDefs.find((item) => item.code === code);
  assignProjects.value = [...(tag?.projectCodes ?? [])];
}

function saveProjects() {
  const result = store.assignTagProjects(assignCode.value, [
    ...assignProjects.value,
  ]);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function saveBind() {
  const result = store.saveTagBind({
    kind: form.kind,
    scope: form.scope,
    tagCodes: [...form.tagCodes],
    targetCode: form.targetCode,
  });
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}
</script>

<template>
  <MdmPage title="标签管理">
    <Button class="mb-3" type="primary" @click="addTag">新增标签</Button>
    <MdmQuery
      :columns="tagColumns"
      :reset-page="tagPage.resetPage"
      :rows="tagRows"
    >
      <template #default="{ rows }">
        <Table
          :data-source="rows"
          :pagination="tagPage.pager"
          row-key="code"
          @change="tagPage.onPage"
        >
          <Table.Column title="标签">
            <template #default="{ record }">
              <Input v-model:value="record.name" />
            </template>
          </Table.Column>
          <Table.Column data-index="code" title="编码" width="140" />
          <Table.Column data-index="projectText" title="字段项目" />
          <Table.Column title="启用" width="90">
            <template #default="{ record }">
              <Switch v-model:checked="record.enabled" />
            </template>
          </Table.Column>
          <Table.Column title="操作" width="140">
            <template #default="{ record }">
              <Button type="link" @click="saveTag(record)">保存</Button>
              <Button danger type="link" @click="removeTag(record.code)">
                删除
              </Button>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>

    <div class="mb-3 mt-6 flex flex-wrap items-center gap-2">
      <Select
        :options="tagOptionsForAssign"
        placeholder="选择标签"
        style="width: 180px"
        :value="assignCode || undefined"
        @change="onAssignTag"
      />
      <Select
        v-model:value="assignProjects"
        mode="multiple"
        option-filter-prop="label"
        :options="projectOptions"
        placeholder="分配字段项目"
        show-search
        style="width: 360px"
      />
      <Button type="primary" @click="saveProjects">按标签分配</Button>
    </div>

    <div class="mb-3 mt-6 flex flex-wrap items-center gap-2">
      <Select
        v-model:value="form.scope"
        :options="scopeOptions"
        style="width: 120px"
      />
      <Select
        v-model:value="form.kind"
        :options="kindOptions"
        style="width: 120px"
      />
      <Select
        v-model:value="form.targetCode"
        allow-clear
        option-filter-prop="label"
        :options="targets"
        placeholder="类目或类型"
        show-search
        style="width: 240px"
      />
      <Checkbox.Group v-model:value="form.tagCodes" :options="tagOptions" />
      <Button type="primary" @click="saveBind">保存打标</Button>
    </div>
    <MdmQuery
      :columns="bindColumns"
      :reset-page="bindPage.resetPage"
      :rows="bindRows"
    >
      <template #default="{ rows }">
        <Table
          :data-source="rows"
          :pagination="bindPage.pager"
          row-key="id"
          @change="bindPage.onPage"
        >
          <Table.Column data-index="scopeText" title="范围" width="100" />
          <Table.Column data-index="kindText" title="对象" width="100" />
          <Table.Column data-index="targetName" title="名称" />
          <Table.Column data-index="tags" title="标签" />
        </Table>
      </template>
    </MdmQuery>
  </MdmPage>
</template>
