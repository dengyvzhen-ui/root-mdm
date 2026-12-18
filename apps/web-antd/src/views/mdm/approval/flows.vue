<script lang="ts" setup>
import type { Domain, FlowNodeTemplate, FlowTemplate } from '#/mdm/types';

import { computed, ref } from 'vue';

import {
  Button,
  Input,
  InputNumber,
  message,
  Select,
  Table,
} from 'ant-design-vue';

import { ACTORS, defaultActorId, DOMAIN_LABEL } from '#/mdm/constants';
import { SKU_PANES } from '#/mdm/sku-template';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

interface DraftNode extends FlowNodeTemplate {
  key: string;
}

const store = useMdmStore();
const current = ref('');
const draft = ref<DraftNode[]>([]);
const script = ref('');
const bindKind = ref<'pane' | 'template'>('template');
const bindKey = ref('');
const flowName = ref('');
let keySeed = 1;

const domainOptions = computed(() => store.enumOptions('domain'));
const bindKindOptions = computed(() => store.enumOptions('flowBind'));
const assignOptions = computed(() => store.enumOptions('assignMode'));
const modeOptions = computed(() => store.enumOptions('approvalMode'));
const personOptions = ACTORS.map((item) => ({
  label: `${item.name} · ${item.role}`,
  value: item.id,
}));

const bindOptions = computed(() => {
  if (bindKind.value === 'pane') {
    return SKU_PANES.map((item) => ({ label: item.label, value: item.key }));
  }
  return store.db.fieldTemplates.map((item) => ({
    label: item.name,
    value: item.code,
  }));
});

function peopleOf(domain: Domain) {
  return ACTORS.filter((item) => item.domain === domain).map((item) => ({
    label: item.name,
    value: item.id,
  }));
}

function openFlow(code: string) {
  const flow = store.db.flows.find((item) => item.code === code);
  if (flow) {
    edit(flow);
  }
}

function edit(flow: FlowTemplate) {
  current.value = flow.code;
  flowName.value = flow.name;
  script.value = flow.script ?? '';
  bindKind.value = flow.bindKind ?? 'template';
  bindKey.value = flow.bindKey ?? '';
  draft.value = flow.nodes.map((item) => ({
    ...item,
    actorId: item.actorId || defaultActorId(item.domain),
    assignMode: item.assignMode ?? 'role',
    key: `n${keySeed++}`,
  }));
}

function addFlow() {
  const result = store.createFlow({
    bindKey: bindKey.value || store.db.fieldTemplates[0]?.code || 'TPL-RD',
    bindKind: bindKind.value,
    name: '新审批流',
  });
  if (!result.ok || !result.id) {
    message.error(result.message);
    return;
  }
  const flow = store.db.flows.find((item) => item.code === result.id);
  if (flow) {
    edit(flow);
  }
  message.success(result.message);
}

function addNode() {
  draft.value.push({
    actorId: defaultActorId('mdm'),
    assignMode: 'role',
    domain: 'mdm',
    group: 1,
    key: `n${keySeed++}`,
    mode: 'approve',
    roleName: '主数据运营',
  });
}

function removeNode(index: number) {
  draft.value.splice(index, 1);
}

function onMode(node: DraftNode, mode: 'person' | 'role') {
  node.assignMode = mode;
  if (mode === 'role') {
    node.actorId = defaultActorId(node.domain);
    node.roleName = store.enumLabel(
      'domain',
      node.domain,
      DOMAIN_LABEL[node.domain],
    );
  }
}

function onRole(node: DraftNode, domain: Domain) {
  node.domain = domain;
  node.roleName = store.enumLabel('domain', domain, DOMAIN_LABEL[domain]);
  node.actorId = defaultActorId(domain);
}

function onPerson(node: DraftNode, actorId: string) {
  const person = ACTORS.find((item) => item.id === actorId);
  if (!person) {
    return;
  }
  node.actorId = person.id;
  if (node.assignMode === 'person') {
    node.domain = person.domain;
    node.roleName = person.role;
  }
}

function save() {
  const nodes = draft.value.map((item) => ({
    actorId: item.actorId,
    assignMode: item.assignMode,
    domain: item.domain,
    group: item.group,
    mode: item.mode,
    roleName: item.roleName,
  }));
  const result = store.saveFlow(current.value, nodes, {
    bindKey: bindKey.value,
    bindKind: bindKind.value,
    name: flowName.value,
    script: script.value,
  });
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

const flowRows = computed(() =>
  store.db.flows.map((item) => ({
    bindKey: item.bindKey ?? '',
    bindKind: item.bindKind === 'pane' ? '页签' : '模板',
    code: item.code,
    name: item.name,
    script: item.script ?? '',
  })),
);
</script>

<template>
  <MdmPage title="审批流配置">
    <div class="mb-3 flex flex-wrap items-center gap-2">
      <Select
        v-model:value="bindKind"
        :options="bindKindOptions"
        style="width: 140px"
      />
      <Select
        v-model:value="bindKey"
        :options="bindOptions"
        placeholder="绑定对象"
        style="width: 220px"
      />
      <Button type="primary" @click="addFlow">新增</Button>
    </div>
    <Table
      :data-source="flowRows"
      :pagination="false"
      row-key="code"
      class="mb-4"
    >
      <Table.Column data-index="name" title="流程" width="160" />
      <Table.Column data-index="bindKind" title="绑定" width="100" />
      <Table.Column data-index="bindKey" title="对象" width="140" />
      <Table.Column data-index="script" title="脚本" />
      <Table.Column title="操作" width="90">
        <template #default="{ record }">
          <Button type="link" @click="openFlow(record.code)"> 编辑 </Button>
        </template>
      </Table.Column>
    </Table>
    <template v-if="current">
      <div class="mb-3 flex flex-wrap items-center gap-2">
        <Input v-model:value="flowName" style="width: 200px" />
        <Input v-model:value="script" placeholder="脚本" style="width: 280px" />
        <Button @click="addNode">增加节点</Button>
        <Button type="primary" @click="save">保存</Button>
      </div>
      <Table :data-source="draft" :pagination="false" row-key="key">
        <Table.Column title="指派" width="120">
          <template #default="{ record }">
            <Select
              :options="assignOptions"
              :value="record.assignMode"
              style="width: 100px"
              @change="(value) => onMode(record, value as 'person' | 'role')"
            />
          </template>
        </Table.Column>
        <Table.Column title="角色" width="150">
          <template #default="{ record }">
            <Select
              :disabled="record.assignMode === 'person'"
              :options="domainOptions"
              :value="record.domain"
              style="width: 130px"
              @change="(value) => onRole(record, value as Domain)"
            />
          </template>
        </Table.Column>
        <Table.Column title="人员" width="180">
          <template #default="{ record }">
            <Select
              :options="
                record.assignMode === 'person'
                  ? personOptions
                  : peopleOf(record.domain)
              "
              :value="record.actorId"
              style="width: 160px"
              @change="(value) => onPerson(record, String(value))"
            />
          </template>
        </Table.Column>
        <Table.Column title="方式" width="120">
          <template #default="{ record }">
            <Select
              v-model:value="record.mode"
              :options="modeOptions"
              style="width: 100px"
            />
          </template>
        </Table.Column>
        <Table.Column title="层级" width="90">
          <template #default="{ record }">
            <InputNumber v-model:value="record.group" :min="1" />
          </template>
        </Table.Column>
        <Table.Column title="" width="70">
          <template #default="{ index }">
            <Button danger type="link" @click="removeNode(index)">删除</Button>
          </template>
        </Table.Column>
      </Table>
    </template>
  </MdmPage>
</template>
