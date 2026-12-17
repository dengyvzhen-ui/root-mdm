<script lang="ts" setup>
import type { TemplatePick } from '#/mdm/types';

import { computed, ref } from 'vue';

import {
  Button,
  Card,
  Checkbox,
  Input,
  message,
  Select,
  Space,
  Table,
  Tag,
} from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const currentCode = ref('');
const isNew = ref(false);
const name = ref('');
const code = ref('');
const draft = ref<TemplatePick[]>([]);

const projects = computed(() =>
  store.db.fieldDefs.filter((item) => item.kind === 'project'),
);

const projectOptions = computed(() =>
  projects.value.map((item) => ({ label: item.name, value: item.code })),
);

const selectedProjects = computed(() =>
  draft.value.map((item) => item.projectCode),
);

const currentRow = computed(() =>
  store.db.fieldTemplates.find((item) => item.code === currentCode.value),
);

function clone(picks: TemplatePick[]) {
  return picks.map((item) => ({
    elementCodes: [...item.elementCodes],
    projectCode: item.projectCode,
  }));
}

function load(templateCode: string) {
  const row = store.db.fieldTemplates.find(
    (item) => item.code === templateCode,
  );
  if (!row) {
    return;
  }
  isNew.value = false;
  currentCode.value = row.code;
  code.value = row.code;
  name.value = row.name;
  draft.value = clone(row.draft);
}

function createNew() {
  isNew.value = true;
  currentCode.value = '';
  code.value = '';
  name.value = '';
  draft.value = [];
}

function elementsOf(projectCode: string) {
  const project = projects.value.find((item) => item.code === projectCode);
  return (project?.elementCodes ?? []).flatMap((item) => {
    const field = store.db.fieldDefs.find((row) => row.code === item);
    if (!field || field.kind !== 'element') {
      return [];
    }
    return [{ label: field.name, value: field.code }];
  });
}

function onProjects(value: unknown) {
  const codes = Array.isArray(value) ? value.map(String) : [];
  const next: TemplatePick[] = [];
  for (const projectCode of codes) {
    const existing = draft.value.find(
      (item) => item.projectCode === projectCode,
    );
    if (existing) {
      next.push(existing);
      continue;
    }
    const project = projects.value.find((item) => item.code === projectCode);
    next.push({
      elementCodes: [...(project?.elementCodes ?? [])],
      projectCode,
    });
  }
  draft.value = next;
}

function setElements(projectCode: string, value: unknown) {
  const pick = draft.value.find((item) => item.projectCode === projectCode);
  if (!pick) {
    return;
  }
  pick.elementCodes = Array.isArray(value) ? value.map(String) : [];
}

function projectName(projectCode: string) {
  return (
    projects.value.find((item) => item.code === projectCode)?.name ??
    projectCode
  );
}

function payload() {
  return {
    code: code.value,
    draft: clone(draft.value),
    isNew: isNew.value,
    name: name.value,
  };
}

function save(quiet = false) {
  const result = store.saveFieldTemplate(payload());
  if (!result.ok) {
    message.error(result.message);
    return false;
  }
  if (!quiet) {
    message.success(result.message);
  }
  const saved = result.id || code.value.trim().toUpperCase();
  load(saved);
  return true;
}

function raise() {
  if (!save(true)) {
    return;
  }
  const result = store.raiseTemplate(code.value.trim().toUpperCase());
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
  load(code.value.trim().toUpperCase());
}

function copyAsNew() {
  if (!currentCode.value) {
    message.error('请先选择要复制的模版');
    return;
  }
  isNew.value = true;
  currentCode.value = '';
  name.value = name.value.includes('非产研')
    ? name.value.replace('非产研', '产研')
    : `${name.value}副本`;
  code.value = '';
}

function lower() {
  if (isNew.value) {
    message.error('请先保存模版');
    return;
  }
  const result = store.lowerTemplate(currentCode.value);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
  load(currentCode.value);
}
</script>

<template>
  <MdmPage title="字段模版配置">
    <div class="grid gap-4 lg:grid-cols-[240px_1fr]">
      <Card size="small" title="模版">
        <Button class="mb-3" type="primary" @click="createNew">新建模版</Button>
        <button
          v-for="item in store.db.fieldTemplates"
          :key="item.code"
          class="mb-2 block w-full rounded border px-3 py-2 text-left"
          :class="currentCode === item.code && !isNew ? 'border-primary' : ''"
          type="button"
          @click="load(item.code)"
        >
          <span>{{ item.name }}</span>
          <span class="ml-2 text-xs text-gray-400">
            v{{ item.currentVersion || 0 }}
          </span>
        </button>
      </Card>
      <Card v-if="isNew || currentCode" size="small" title="模版内容">
        <div class="mb-3 flex flex-wrap items-center gap-3">
          <Input
            v-model:value="name"
            placeholder="模版名称"
            style="width: 220px"
          />
          <Input
            v-model:value="code"
            :disabled="!isNew"
            placeholder="模版编号"
            style="width: 180px"
          />
          <Tag v-if="currentRow">
            当前版本 v{{ currentRow.currentVersion || 0 }}
          </Tag>
          <Space>
            <Button @click="save()">保存</Button>
            <Button :disabled="isNew" @click="copyAsNew">复制</Button>
            <Button @click="lower">降版本</Button>
            <Button type="primary" @click="raise">升版本</Button>
          </Space>
        </div>
        <div class="mb-2">字段项目</div>
        <Select
          class="mb-4"
          mode="multiple"
          option-filter-prop="label"
          :options="projectOptions"
          show-search
          style="width: 100%"
          :value="selectedProjects"
          @change="onProjects"
        />
        <div
          v-for="pick in draft"
          :key="pick.projectCode"
          class="mb-4 rounded border p-3"
        >
          <div class="mb-2 font-medium">
            {{ projectName(pick.projectCode) }}
          </div>
          <Checkbox.Group
            :options="elementsOf(pick.projectCode)"
            :value="pick.elementCodes"
            @change="(value) => setElements(pick.projectCode, value)"
          />
        </div>
        <Table
          v-if="currentRow"
          :data-source="currentRow.versions"
          :pagination="false"
          row-key="version"
          size="small"
        >
          <Table.Column data-index="version" title="版本" width="80" />
          <Table.Column title="项目" width="80">
            <template #default="{ record }">
              {{ record.picks.length }}
            </template>
          </Table.Column>
          <Table.Column title="字段" width="80">
            <template #default="{ record }">
              {{ record.snapshot.length }}
            </template>
          </Table.Column>
          <Table.Column data-index="createdAt" title="时间" />
          <Table.Column title="" width="100">
            <template #default="{ record }">
              <Tag v-if="record.version === currentRow?.currentVersion">
                当前
              </Tag>
            </template>
          </Table.Column>
        </Table>
      </Card>
    </div>
  </MdmPage>
</template>
