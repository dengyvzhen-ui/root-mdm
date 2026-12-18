<script lang="ts" setup>
import type { LifeSystem } from '#/mdm/types';

import { computed, reactive, ref } from 'vue';

import {
  Button,
  FormItem,
  Input,
  InputNumber,
  message,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
} from 'ant-design-vue';

import { ensureLifeConfig, LIFE_SYSTEMS } from '#/mdm/lifecycle-config';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import StatusRules from './status-rules.vue';

const store = useMdmStore();
ensureLifeConfig(store.db);
const tab = ref('center');
const creating = ref(false);
const adding = ref(false);
const editingCode = ref('');
const draft = reactive({
  allowPurchase: false,
  allowSale: false,
  name: '',
  no: 6,
  rule: '',
  statusCode: '',
});
const domainDraft = reactive({
  code: '',
  name: '',
  system: 'rd' as LifeSystem,
});

function centerList() {
  return Array.isArray(store.db.centerLifecycles)
    ? store.db.centerLifecycles
    : [];
}

function domainList() {
  return Array.isArray(store.db.domainLifeStatuses)
    ? store.db.domainLifeStatuses
    : [];
}

function lifeRank(row: { code: string; no: number }) {
  if (row.code === 'GA') {
    return 2.5;
  }
  if (row.no === 0) {
    return 90;
  }
  return row.no;
}

const centerRows = computed(() =>
  [...centerList()].toSorted((a, b) => lifeRank(a) - lifeRank(b)),
);

function rowsOf(system: LifeSystem) {
  return domainList().filter((item) => item.system === system);
}

function optionsOf(system: LifeSystem) {
  return rowsOf(system).map((item) => ({
    label: item.name,
    value: item.id,
  }));
}

function linkedIds(system: LifeSystem, centerCode: string) {
  return rowsOf(system)
    .filter((item) => item.centerCode === centerCode)
    .map((item) => item.id);
}

function openCreate() {
  const max = Math.max(0, ...centerList().map((item) => item.no));
  editingCode.value = '';
  draft.statusCode = '';
  draft.name = '';
  draft.no = max + 1;
  draft.allowSale = false;
  draft.allowPurchase = false;
  draft.rule = '';
  creating.value = true;
}

function openEdit(record: {
  allowPurchase: boolean;
  allowSale: boolean;
  code: string;
  name: string;
  no: number;
  rule: string;
  statusCode: string;
}) {
  editingCode.value = record.code;
  draft.statusCode = record.statusCode;
  draft.name = record.name;
  draft.no = record.no;
  draft.allowSale = record.allowSale;
  draft.allowPurchase = record.allowPurchase;
  draft.rule = record.rule;
  creating.value = true;
}

function submitCreate() {
  const payload = {
    allowPurchase: draft.allowPurchase,
    allowSale: draft.allowSale,
    name: draft.name,
    no: draft.no,
    rule: draft.rule,
    statusCode: draft.statusCode,
  };
  const result = editingCode.value
    ? store.updateCenterLifecycle(editingCode.value, payload)
    : store.createCenterLifecycle(payload);
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  message.success(result.message);
  creating.value = false;
}

function removeCenter(code: string) {
  const result = store.removeCenterLifecycle(code);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function toggle(
  record: { allowPurchase: boolean; allowSale: boolean; code: string },
  gate: 'purchase' | 'sale',
) {
  const allow = gate === 'sale' ? !record.allowSale : !record.allowPurchase;
  const result = store.setCenterGate(record.code, gate, allow);
  if (!result.ok) {
    message.error(result.message);
  }
}

function onLink(system: LifeSystem, centerCode: string, value: unknown) {
  const ids = Array.isArray(value) ? value.map(String) : [];
  const result = store.linkSystemStatuses(system, centerCode, ids);
  if (!result.ok) {
    message.error(result.message);
  }
}

function sync(system: LifeSystem) {
  message.success(store.syncDomainLife(system).message);
}

function openAdd(system: LifeSystem) {
  domainDraft.system = system;
  domainDraft.code = '';
  domainDraft.name = '';
  adding.value = true;
}

function submitAdd() {
  const result = store.addDomainLife({
    code: domainDraft.code,
    name: domainDraft.name,
    remark: '',
    system: domainDraft.system,
  });
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  message.success(result.message);
  adding.value = false;
}

const whenText: Record<string, string> = {
  physical: '实物',
  purchasable: '可采购',
  sellable: '可销售',
};
const whenHint: Record<string, string> = {
  physical: '类型或类目打了「是否实物」就下发，不看当前状态',
  purchasable: '当前状态允许采购，且类型或类目打了「是否采购」',
  sellable: '当前状态允许销售，且类型或类目打了「是否销售」',
};

const dispatchRows = computed(() => {
  const rules = Array.isArray(store.db.dispatchRules)
    ? store.db.dispatchRules
    : [];
  return rules.map((item) => ({
    enabled: item.enabled,
    hint: whenHint[item.when] ?? item.when,
    id: item.id,
    target: item.target,
    whenText: whenText[item.when] ?? item.when,
  }));
});

function textFrom(event: Event) {
  const target = event.target;
  if (target instanceof HTMLInputElement) {
    return target.value;
  }
  return '';
}

function saveDispatch(id: string, target: string, enabled: boolean) {
  const result = store.saveDispatchRule(id, target, enabled);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function removeDomain(id: string) {
  const result = store.removeDomainLife(id);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

const addingLabel = computed(
  () =>
    LIFE_SYSTEMS.find((item) => item.key === domainDraft.system)?.label ?? '',
);
</script>

<template>
  <MdmPage title="生命周期卡控">
    <Tabs v-model:active-key="tab">
      <Tabs.TabPane key="center" tab="商品中心">
        <div class="mb-3">
          <Button type="primary" @click="openCreate">新建状态</Button>
        </div>
        <Table
          :data-source="centerRows"
          :pagination="false"
          row-key="code"
          :scroll="{ x: 2280 }"
          size="small"
        >
          <Table.Column fixed="left" title="编号" :width="72">
            <template #default="{ record }">
              {{ record.code === 'GA' ? '—' : record.no }}
            </template>
          </Table.Column>
          <Table.Column fixed="left" title="状态编码" :width="108">
            <template #default="{ record }">
              <span v-if="record.statusCode" class="code">{{
                record.statusCode
              }}</span>
              <span v-else class="opacity-40">—</span>
            </template>
          </Table.Column>
          <Table.Column
            data-index="name"
            fixed="left"
            title="名称"
            :width="100"
          />
          <Table.Column title="销售" :width="88">
            <template #default="{ record }">
              <Tag
                class="gate"
                :color="record.allowSale ? 'green' : 'red'"
                @click="toggle(record, 'sale')"
              >
                {{ record.allowSale ? '允许' : '禁止' }}
              </Tag>
            </template>
          </Table.Column>
          <Table.Column title="采购" :width="88">
            <template #default="{ record }">
              <Tag
                class="gate"
                :color="record.allowPurchase ? 'green' : 'red'"
                @click="toggle(record, 'purchase')"
              >
                {{ record.allowPurchase ? '允许' : '禁止' }}
              </Tag>
            </template>
          </Table.Column>
          <Table.Column data-index="rule" title="卡控说明" :width="280" />
          <Table.Column
            v-for="system in LIFE_SYSTEMS"
            :key="system.key"
            :title="system.label"
            :width="210"
          >
            <template #default="{ record }">
              <Select
                allow-clear
                :max-tag-count="2"
                mode="multiple"
                :options="optionsOf(system.key)"
                placeholder="未关联"
                style="width: 180px"
                :value="linkedIds(system.key, record.code)"
                @change="(value) => onLink(system.key, record.code, value)"
              />
            </template>
          </Table.Column>
          <Table.Column fixed="right" title="操作" :width="110">
            <template #default="{ record }">
              <Space v-if="!record.builtin" :size="0">
                <Button type="link" @click="openEdit(record)">编辑</Button>
                <Popconfirm
                  title="删除该状态？"
                  @confirm="removeCenter(record.code)"
                >
                  <Button danger type="link">删除</Button>
                </Popconfirm>
              </Space>
              <span v-else class="text-xs opacity-50">编号锁定</span>
            </template>
          </Table.Column>
        </Table>
      </Tabs.TabPane>

      <Tabs.TabPane key="flow" tab="状态流转">
        <StatusRules />
      </Tabs.TabPane>

      <Tabs.TabPane key="dispatch" tab="下发映射">
        <p class="mb-3 text-sm opacity-70">
          可销售的下发销售，可采购的下发采购，实物的下发
          WMS。三个标签在基础资料的标签管理里维护，打在商品的类型或类目上。电商中台和关务仍随发布下发。
        </p>
        <Table
          :data-source="dispatchRows"
          :pagination="false"
          row-key="id"
          size="small"
        >
          <Table.Column data-index="whenText" title="条件" width="120" />
          <Table.Column data-index="hint" title="何时下发" />
          <Table.Column title="下发系统" width="220">
            <template #default="{ record }">
              <Input
                :value="record.target"
                @blur="
                  (event) =>
                    saveDispatch(record.id, textFrom(event), record.enabled)
                "
              />
            </template>
          </Table.Column>
          <Table.Column title="启用" width="90">
            <template #default="{ record }">
              <Switch
                :checked="record.enabled"
                @change="
                  (value) =>
                    saveDispatch(record.id, record.target, Boolean(value))
                "
              />
            </template>
          </Table.Column>
        </Table>
      </Tabs.TabPane>

      <Tabs.TabPane
        v-for="system in LIFE_SYSTEMS"
        :key="system.key"
        :tab="system.label"
      >
        <div class="mb-3">
          <Space>
            <Button type="primary" @click="sync(system.key)">同步状态</Button>
            <Button @click="openAdd(system.key)">新增状态</Button>
          </Space>
        </div>
        <Table
          :data-source="rowsOf(system.key)"
          :pagination="false"
          row-key="id"
          size="small"
        >
          <Table.Column data-index="code" title="状态编码" width="160" />
          <Table.Column data-index="name" title="名称" />
          <Table.Column title="操作" width="90">
            <template #default="{ record }">
              <Popconfirm
                v-if="record.origin === 'manual'"
                title="删除该状态？"
                @confirm="removeDomain(record.id)"
              >
                <Button danger type="link">删除</Button>
              </Popconfirm>
            </template>
          </Table.Column>
        </Table>
      </Tabs.TabPane>
    </Tabs>

    <Modal
      v-model:open="creating"
      :title="editingCode ? '编辑商品中心状态' : '新建商品中心状态'"
      @ok="submitCreate"
    >
      <FormItem label="状态编码" required>
        <Input v-model:value="draft.statusCode" placeholder="例如：EOL" />
      </FormItem>
      <FormItem label="名称" required>
        <Input v-model:value="draft.name" placeholder="例如：已退市" />
      </FormItem>
      <FormItem label="编号" required>
        <InputNumber
          v-model:value="draft.no"
          :disabled="Boolean(editingCode)"
          :min="0"
          :precision="0"
        />
      </FormItem>
      <FormItem label="销售">
        <Switch v-model:checked="draft.allowSale" />
      </FormItem>
      <FormItem label="采购">
        <Switch v-model:checked="draft.allowPurchase" />
      </FormItem>
      <FormItem label="卡控说明">
        <Input v-model:value="draft.rule" />
      </FormItem>
    </Modal>

    <Modal
      v-model:open="adding"
      :title="`新增${addingLabel}状态`"
      @ok="submitAdd"
    >
      <FormItem label="状态编码" required>
        <Input v-model:value="domainDraft.code" />
      </FormItem>
      <FormItem label="名称" required>
        <Input v-model:value="domainDraft.name" />
      </FormItem>
    </Modal>
  </MdmPage>
</template>

<style scoped>
.code {
  font-weight: 600;
  color: #ff4d4f;
}

.gate {
  cursor: pointer;
}
</style>
