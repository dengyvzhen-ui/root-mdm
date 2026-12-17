<script lang="ts" setup>
import { ref } from 'vue';

import { Alert, Button, Card, Input, Space, Tag } from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const code = ref('PSKU-PUMP-WH');
const alias = ref('HIS-PUMP-2019');
const masterResult = ref('');
const aliasResult = ref('');
const masterOk = ref<boolean | null>(null);
const aliasOk = ref<boolean | null>(null);

function checkMaster() {
  const result = store.poolCheck(code.value);
  masterOk.value = result.ok;
  masterResult.value = result.message;
}

function checkAlias() {
  const resolved = store.resolveCode(alias.value);
  if (resolved.via === 'none') {
    aliasOk.value = false;
    aliasResult.value = '没有反解到主码';
    return;
  }
  aliasOk.value = true;
  if (resolved.via === 'alias') {
    aliasResult.value = `别名 ${resolved.alias?.aliasCode} → 主码 ${resolved.alias?.masterCode}`;
    return;
  }
  aliasResult.value = `这是主码 ${resolved.master?.code}`;
}
</script>

<template>
  <MdmPage
    description="产研和产研以外的建码共用一个号池。别名只用于反解，不能写进主码字段。供应链 SKU 必须挂产品 SKU。"
    title="号池与编码"
  >
    <Alert
      class="mb-4"
      message="一物一码。历史码、渠道码、平台码、PLM 码都挂到唯一主码。同一产品 SKU 可以有多家供应商，箱规和报价各自独立。"
      show-icon
      type="info"
    />
    <div class="grid gap-4 md:grid-cols-2">
      <Card title="主码查重">
        <Space>
          <Input v-model:value="code" placeholder="输入拟用主码" />
          <Button type="primary" @click="checkMaster">查号池</Button>
        </Space>
        <div v-if="masterResult" class="mt-3">
          <Tag :color="masterOk ? 'green' : 'red'">
            {{ masterOk ? '可用' : '占用' }}
          </Tag>
          {{ masterResult }}
        </div>
      </Card>
      <Card title="别名反解">
        <Space>
          <Input v-model:value="alias" placeholder="输入别名或主码" />
          <Button type="primary" @click="checkAlias">反解</Button>
        </Space>
        <div v-if="aliasResult" class="mt-3">
          <Tag :color="aliasOk ? 'blue' : 'default'">
            {{ aliasOk ? '已反解' : '未命中' }}
          </Tag>
          {{ aliasResult }}
        </div>
      </Card>
    </div>
  </MdmPage>
</template>
