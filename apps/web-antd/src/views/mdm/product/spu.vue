<script lang="ts" setup>
import type { Spu } from '#/mdm/types';

import { computed, reactive, ref } from 'vue';

import {
  Button,
  Drawer,
  FormItem,
  Input,
  message,
  Modal,
  Select,
  Space,
  Table,
  Tag,
} from 'ant-design-vue';

import { GOVERNANCE_META } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const keyword = ref('');
const open = ref(false);
const creating = ref(false);
const current = ref<null | Spu>(null);
const patch = reactive({ brandCode: '', categoryCode: '', name: '' });
const draft = reactive({ brandCode: '', categoryCode: '', name: '' });
const rows = computed(() =>
  store.db.spus.filter((item) => {
    const text = `${item.code}${item.name}`.toLowerCase();
    return text.includes(keyword.value.trim().toLowerCase());
  }),
);

const brandOptions = computed(() =>
  store.db.brands.map((item) => ({ label: item.name, value: item.code })),
);
const categoryOptions = computed(() =>
  store.db.categories.map((item) => ({ label: item.name, value: item.code })),
);

function brandName(code: string) {
  return store.db.brands.find((item) => item.code === code)?.name ?? code;
}

function categoryName(code: string) {
  return store.db.categories.find((item) => item.code === code)?.name ?? code;
}

function openCreate() {
  draft.name = '';
  draft.brandCode = brandOptions.value[0]?.value ?? '';
  draft.categoryCode = categoryOptions.value[0]?.value ?? '';
  creating.value = true;
}

function submitCreate() {
  const result = store.createNonRdSpu({ ...draft });
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  message.success(result.message);
  creating.value = false;
}

function show(record: Spu) {
  current.value = record;
  patch.name = record.name;
  patch.brandCode = record.brandCode;
  patch.categoryCode = record.categoryCode;
  open.value = true;
}

function submitChange() {
  if (!current.value) {
    return;
  }
  const diff: Record<string, string> = {};
  if (patch.name !== current.value.name) {
    diff.name = patch.name;
  }
  if (patch.brandCode !== current.value.brandCode) {
    diff.brandCode = patch.brandCode;
  }
  if (patch.categoryCode !== current.value.categoryCode) {
    diff.categoryCode = patch.categoryCode;
  }
  const result = store.requestMasterChange('spu', current.value.code, diff);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
  open.value = false;
}
</script>

<template>
  <MdmPage
    description="SPU 是商品族，挂在它下面的产品 SKU 才是唯一主码。产研 SPU 由 PLM 同步，只可申请变更；非产研 SPU 在此创建。"
    title="SPU"
  >
    <div class="mb-3 flex items-center justify-between">
      <Input
        v-model:value="keyword"
        allow-clear
        placeholder="搜索编码或名称"
        style="width: 280px"
      />
      <Space>
        <Button
          href="https://srm.luteos.com/user/login?redirect=%2Fdashboard-srm"
          target="_blank"
          type="link"
        >
          SRM创建入口
        </Button>
        <Button type="primary" @click="openCreate">新建非产研 SPU</Button>
      </Space>
    </div>
    <Table :data-source="rows" :pagination="{ pageSize: 8 }" row-key="code">
      <Table.Column data-index="code" title="SPU" width="170" />
      <Table.Column data-index="name" title="名称" />
      <Table.Column title="品牌" width="140">
        <template #default="{ record }">
          {{ brandName(record.brandCode) }}
        </template>
      </Table.Column>
      <Table.Column title="类目" width="140">
        <template #default="{ record }">
          {{ categoryName(record.categoryCode) }}
        </template>
      </Table.Column>
      <Table.Column title="来源" width="100">
        <template #default="{ record }">
          {{ record.track === 'rd' ? '产研' : '非产研' }}
        </template>
      </Table.Column>
      <Table.Column data-index="version" title="版本" width="80" />
      <Table.Column title="状态" width="110">
        <template #default="{ record }">
          <Tag :color="GOVERNANCE_META[record.governance]?.color">
            {{ GOVERNANCE_META[record.governance]?.label }}
          </Tag>
        </template>
      </Table.Column>
      <Table.Column title="操作" width="100">
        <template #default="{ record }">
          <Button type="link" @click="show(record)">申请变更</Button>
        </template>
      </Table.Column>
    </Table>

    <Modal v-model:open="creating" title="新建非产研 SPU" @ok="submitCreate">
      <FormItem label="名称" required>
        <Input v-model:value="draft.name" placeholder="例如：线下礼盒套装" />
      </FormItem>
      <FormItem label="品牌" required>
        <Select v-model:value="draft.brandCode" :options="brandOptions" />
      </FormItem>
      <FormItem label="类目" required>
        <Select v-model:value="draft.categoryCode" :options="categoryOptions" />
      </FormItem>
      <p class="text-xs opacity-60">
        只创建非产研 SPU。产研 SPU 从 PLM 同步，不在这里新建。编码自动生成。
      </p>
    </Modal>

    <Drawer v-model:open="open" title="申请变更 SPU" width="480">
      <FormItem label="名称">
        <Input v-model:value="patch.name" />
      </FormItem>
      <FormItem label="品牌">
        <Select v-model:value="patch.brandCode" :options="brandOptions" />
      </FormItem>
      <FormItem label="类目">
        <Select v-model:value="patch.categoryCode" :options="categoryOptions" />
      </FormItem>
      <Space>
        <Button type="primary" @click="submitChange">提交审批</Button>
      </Space>
    </Drawer>
  </MdmPage>
</template>
