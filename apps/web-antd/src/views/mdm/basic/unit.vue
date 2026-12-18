<script lang="ts" setup>
import type { RefItem, UnitConversion } from '#/mdm/types';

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

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';

const store = useMdmStore();
const unitPage = usePager();
const convPage = usePager();
const active = ref('units');

const unitRows = computed(() => store.db.units);
const convRows = computed(() => store.db.unitConversions);

function unitName(code: string) {
  const found = store.db.units.find((item) => item.code === code);
  return found ? found.name : code;
}

const unitOptions = computed(() =>
  store.db.units
    .filter((item) => item.enabled)
    .map((item) => ({
      label: `${item.name}（${item.code}）`,
      value: item.code,
    })),
);

// ---- 计量单位 ----
const unitOpen = ref(false);
const unitEditing = ref(false);
const unitForm = reactive<RefItem>({
  code: '',
  enabled: true,
  extra: '',
  name: '',
  parentCode: '',
});

function createUnit() {
  unitEditing.value = false;
  Object.assign(unitForm, {
    code: '',
    enabled: true,
    extra: '',
    name: '',
    parentCode: '',
  });
  unitOpen.value = true;
}

function editUnit(record: RefItem) {
  unitEditing.value = true;
  Object.assign(unitForm, record);
  unitOpen.value = true;
}

function saveUnit() {
  const result = store.upsertRef('unit', { ...unitForm });
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  message.success(result.message);
}

function removeUnit(code: string) {
  const result = store.removeRef('unit', code);
  if (result.ok) {
    message.success(result.message);
  } else {
    message.error(result.message);
  }
}

// ---- 单位转换 ----
const convOpen = ref(false);
const convEditing = ref(false);
const convForm = reactive<UnitConversion>({
  code: '',
  enabled: true,
  fromCode: '',
  ratio: 1,
  remark: '',
  toCode: '',
});

function createConv() {
  convEditing.value = false;
  Object.assign(convForm, {
    code: '',
    enabled: true,
    fromCode: '',
    ratio: 1,
    remark: '',
    toCode: '',
  });
  convOpen.value = true;
}

function editConv(record: UnitConversion) {
  convEditing.value = true;
  Object.assign(convForm, record);
  convOpen.value = true;
}

function saveConv() {
  const result = store.upsertUnitConversion({ ...convForm });
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  message.success(result.message);
}

function removeConv(code: string) {
  const result = store.removeUnitConversion(code);
  if (result.ok) {
    message.success(result.message);
  } else {
    message.error(result.message);
  }
}
</script>

<template>
  <MdmPage title="计量单位">
    <Tabs v-model:active-key="active">
      <Tabs.TabPane key="units" tab="计量单位">
        <div class="mb-3">
          <Button type="primary" @click="createUnit">新增单位</Button>
        </div>
        <MdmQuery
          :columns="[
            { key: 'code', label: '编码' },
            { key: 'name', label: '名称' },
            { key: 'extra', label: '符号' },
          ]"
          :reset-page="unitPage.resetPage"
          :rows="unitRows"
        >
          <template #default="{ rows: shown }">
            <Table
              :data-source="shown"
              :pagination="unitPage.pager"
              row-key="code"
              @change="unitPage.onPage"
            >
              <Table.Column data-index="code" title="编码" width="160" />
              <Table.Column data-index="name" title="名称" />
              <Table.Column data-index="extra" title="符号" />
              <Table.Column data-index="enabled" title="状态" width="100">
                <template #default="{ record }">
                  <Tag :color="record.enabled ? 'green' : 'default'">
                    {{ record.enabled ? '启用' : '停用' }}
                  </Tag>
                </template>
              </Table.Column>
              <Table.Column title="操作" width="160">
                <template #default="{ record }">
                  <Space>
                    <Button type="link" @click="editUnit(record)">编辑</Button>
                    <Popconfirm
                      title="删除这条单位？"
                      @confirm="removeUnit(record.code)"
                    >
                      <Button danger type="link">删除</Button>
                    </Popconfirm>
                  </Space>
                </template>
              </Table.Column>
            </Table>
          </template>
        </MdmQuery>
      </Tabs.TabPane>
      <Tabs.TabPane key="conv" tab="单位转换">
        <div class="mb-3 flex items-center justify-between">
          <Button type="primary" @click="createConv">新增换算</Button>
        </div>
        <MdmQuery
          :columns="[
            { key: 'code', label: '换算编码' },
            { key: 'fromCode', label: '源单位' },
            { key: 'toCode', label: '目标单位' },
          ]"
          :reset-page="convPage.resetPage"
          :rows="convRows"
        >
          <template #default="{ rows: shown }">
            <Table
              :data-source="shown"
              :pagination="convPage.pager"
              row-key="code"
              @change="convPage.onPage"
            >
              <Table.Column data-index="code" title="换算编码" width="120" />
              <Table.Column title="换算关系" width="220">
                <template #default="{ record }">
                  <Tag color="blue">
                    1 {{ unitName(record.fromCode) }} = {{ record.ratio }}
                    {{ unitName(record.toCode) }}
                  </Tag>
                </template>
              </Table.Column>
              <Table.Column data-index="fromCode" title="源单位" width="110">
                <template #default="{ record }">
                  {{ unitName(record.fromCode) }}（{{ record.fromCode }}）
                </template>
              </Table.Column>
              <Table.Column data-index="toCode" title="目标单位" width="110">
                <template #default="{ record }">
                  {{ unitName(record.toCode) }}（{{ record.toCode }}）
                </template>
              </Table.Column>
              <Table.Column data-index="ratio" title="换算率" width="90" />
              <Table.Column data-index="remark" title="说明" />
              <Table.Column data-index="enabled" title="状态" width="90">
                <template #default="{ record }">
                  <Tag :color="record.enabled ? 'green' : 'default'">
                    {{ record.enabled ? '启用' : '停用' }}
                  </Tag>
                </template>
              </Table.Column>
              <Table.Column title="操作" width="160">
                <template #default="{ record }">
                  <Space>
                    <Button type="link" @click="editConv(record)">编辑</Button>
                    <Popconfirm
                      title="删除这条换算关系？"
                      @confirm="removeConv(record.code)"
                    >
                      <Button danger type="link">删除</Button>
                    </Popconfirm>
                  </Space>
                </template>
              </Table.Column>
            </Table>
          </template>
        </MdmQuery>
      </Tabs.TabPane>
    </Tabs>

    <Modal
      v-model:open="unitOpen"
      :title="unitEditing ? '编辑计量单位' : '新增计量单位'"
      @ok="saveUnit"
    >
      <FormItem label="编码" required>
        <Input v-model:value="unitForm.code" :disabled="unitEditing" />
      </FormItem>
      <FormItem label="名称" required>
        <Input v-model:value="unitForm.name" />
      </FormItem>
      <FormItem label="符号">
        <Input v-model:value="unitForm.extra" />
      </FormItem>
      <FormItem label="启用">
        <Switch v-model:checked="unitForm.enabled" />
      </FormItem>
    </Modal>

    <Modal
      v-model:open="convOpen"
      :title="convEditing ? '编辑单位转换' : '新增单位转换'"
      @ok="saveConv"
    >
      <FormItem label="源单位" required>
        <Select
          v-model:value="convForm.fromCode"
          :options="unitOptions"
          placeholder="选择源单位"
          style="width: 100%"
        />
      </FormItem>
      <FormItem label="目标单位" required>
        <Select
          v-model:value="convForm.toCode"
          :options="unitOptions"
          placeholder="选择目标单位"
          style="width: 100%"
        />
      </FormItem>
      <FormItem label="换算率" required>
        <InputNumber
          v-model:value="convForm.ratio"
          :min="0.0001"
          :precision="4"
          style="width: 100%"
        />
        <div class="mt-1 text-xs text-gray-500">1 源单位 = N 目标单位</div>
      </FormItem>
      <FormItem label="说明">
        <Input
          v-model:value="convForm.remark"
          placeholder="例如：吸奶器标准箱（深圳智造）"
        />
      </FormItem>
      <FormItem label="启用">
        <Switch v-model:checked="convForm.enabled" />
      </FormItem>
    </Modal>
  </MdmPage>
</template>
