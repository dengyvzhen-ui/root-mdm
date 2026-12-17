<script lang="ts" setup>
import type { Domain, FlowNodeTemplate, FlowTemplate } from '#/mdm/types';

import { ref } from 'vue';

import {
  Button,
  Card,
  InputNumber,
  message,
  Select,
  Space,
  Table,
} from 'ant-design-vue';

import { ACTORS, defaultActorId, DOMAIN_LABEL } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

interface DraftNode extends FlowNodeTemplate {
  key: string;
}

const store = useMdmStore();
const current = ref('');
const draft = ref<DraftNode[]>([]);
let keySeed = 1;

const domainOptions = Object.entries(DOMAIN_LABEL).map(([value, label]) => ({
  label,
  value,
}));
const personOptions = ACTORS.map((item) => ({
  label: `${item.name} · ${item.role}`,
  value: item.id,
}));

function peopleOf(domain: Domain) {
  return ACTORS.filter((item) => item.domain === domain).map((item) => ({
    label: item.name,
    value: item.id,
  }));
}

function edit(flow: FlowTemplate) {
  current.value = flow.code;
  draft.value = flow.nodes.map((item) => ({
    ...item,
    actorId: item.actorId || defaultActorId(item.domain),
    assignMode: item.assignMode ?? 'role',
    key: `n${keySeed++}`,
  }));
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
    node.roleName = DOMAIN_LABEL[node.domain];
  }
}

function onRole(node: DraftNode, domain: Domain) {
  node.domain = domain;
  node.roleName = DOMAIN_LABEL[domain];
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
  const nodes = draft.value.map(({ key: _key, ...item }) => item);
  const result = store.saveFlow(current.value, nodes);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}
</script>

<template>
  <MdmPage title="审批流配置">
    <div class="grid gap-4 lg:grid-cols-[280px_1fr]">
      <Card size="small" title="流程">
        <button
          v-for="flow in store.db.flows"
          :key="flow.code"
          class="mb-2 block w-full rounded border px-3 py-2 text-left"
          :class="current === flow.code ? 'border-primary' : ''"
          type="button"
          @click="edit(flow)"
        >
          {{ flow.name }}
        </button>
      </Card>
      <Card size="small" :title="current || '选择流程'">
        <template v-if="current">
          <Button class="mb-3" @click="addNode">增加节点</Button>
          <Table :data-source="draft" :pagination="false" row-key="key">
            <Table.Column title="指派" width="120">
              <template #default="{ record }">
                <Select
                  :value="record.assignMode"
                  :options="[
                    { label: '角色', value: 'role' },
                    { label: '人员', value: 'person' },
                  ]"
                  style="width: 100px"
                  @change="
                    (value) => onMode(record, value as 'person' | 'role')
                  "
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
                  :options="[
                    { label: '审批', value: 'approve' },
                    { label: '会签', value: 'countersign' },
                  ]"
                  style="width: 100px"
                />
              </template>
            </Table.Column>
            <Table.Column title="顺序" width="90">
              <template #default="{ record }">
                <InputNumber v-model:value="record.group" :min="1" />
              </template>
            </Table.Column>
            <Table.Column title="" width="70">
              <template #default="{ index }">
                <Button danger type="link" @click="removeNode(index)">
                  删除
                </Button>
              </template>
            </Table.Column>
          </Table>
          <Space class="mt-3">
            <Button type="primary" @click="save">保存</Button>
          </Space>
        </template>
      </Card>
    </div>
  </MdmPage>
</template>
