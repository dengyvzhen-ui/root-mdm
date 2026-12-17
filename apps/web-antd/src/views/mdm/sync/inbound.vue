<script lang="ts" setup>
import { reactive, ref } from 'vue';

import {
  Button,
  FormItem,
  Input,
  InputNumber,
  message,
  Modal,
  Select,
  Table,
  Tag,
} from 'ant-design-vue';

import { PLM_STATUSES } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const open = ref(false);
const form = reactive({
  boxSpec: '8台/箱',
  brandCode: 'BR-ROOT',
  categoryCode: 'CAT-PUMP',
  gtin: '',
  hsCode: '',
  name: '',
  plmCode: '',
  plmStatus: '试产',
  quote: 160,
  spec: '',
  supplierCode: 'SUP-SZ',
  supplierName: '深圳智造',
  uom: 'PCS',
});

function intake(id: string) {
  const result = store.intakePlm(id);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function create() {
  const result = store.addPayload({
    ...form,
    certs: [],
  });
  if (!result.ok) {
    message.error(result.message);
    return Promise.reject(new Error(result.message));
  }
  message.success(result.message);
}
</script>

<template>
  <MdmPage
    description="产研类仅由 PLM 同步，中心不新建、不改编码。覆盖成品 / 整机、半成品、原材料、结构件（含泵体等零部件）。成品进入销售编码链；半成品、原材料、结构件经 BOM 关联所属成品，不进入销售链。挂接粒度待详设确认。"
    title="PLM 接入"
  >
    <Button class="mb-3" type="primary" @click="open = true">
      模拟接收报文
    </Button>
    <Table :data-source="store.db.payloads" :pagination="false" row-key="id">
      <Table.Column data-index="id" title="报文" width="120" />
      <Table.Column data-index="plmCode" title="PLM 码" width="160" />
      <Table.Column data-index="name" title="名称" />
      <Table.Column data-index="plmStatus" title="PLM 状态" width="120" />
      <Table.Column title="状态" width="100">
        <template #default="{ record }">
          <Tag :color="record.status === 'pending' ? 'gold' : 'green'">
            {{ record.status === 'pending' ? '待接入' : '已接入' }}
          </Tag>
        </template>
      </Table.Column>
      <Table.Column title="操作" width="100">
        <template #default="{ record }">
          <Button
            :disabled="record.status !== 'pending'"
            type="link"
            @click="intake(record.id)"
          >
            接入
          </Button>
        </template>
      </Table.Column>
    </Table>
    <Modal v-model:open="open" title="模拟 PLM 下发" @ok="create">
      <FormItem label="PLM 码" required>
        <Input v-model:value="form.plmCode" />
      </FormItem>
      <FormItem label="名称" required>
        <Input v-model:value="form.name" />
      </FormItem>
      <FormItem label="规格">
        <Input v-model:value="form.spec" />
      </FormItem>
      <FormItem label="PLM 状态">
        <Select
          v-model:value="form.plmStatus"
          :options="PLM_STATUSES.map((item) => ({ label: item, value: item }))"
        />
      </FormItem>
      <FormItem label="GTIN">
        <Input v-model:value="form.gtin" />
      </FormItem>
      <FormItem label="关务归类">
        <Input v-model:value="form.hsCode" />
      </FormItem>
      <FormItem label="报价">
        <InputNumber v-model:value="form.quote" :min="0" style="width: 100%" />
      </FormItem>
    </Modal>
  </MdmPage>
</template>
