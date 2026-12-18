<script lang="ts" setup>
import type { ClearanceLine, ComboLine, Domain, WorkOrder } from '#/mdm/types';

import { computed, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import {
  Button,
  Descriptions,
  DescriptionsItem,
  FormItem,
  Input,
  message,
  Select,
  Space,
  Table,
  Tag,
  Timeline,
  TimelineItem,
} from 'ant-design-vue';

import { DOMAIN_LABEL } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import ContentDrawer from '../components/ContentDrawer.vue';
import MdmPage from '../components/MdmPage.vue';
import MdmQuery from '../components/MdmQuery.vue';
import { usePager } from '../components/use-pager';
import SkuForm from '../product/sku-form.vue';
import PublishPolicy from './publish-policy.vue';

const route = useRoute();
const store = useMdmStore();

function domainLabel(domain: string) {
  const fallback = DOMAIN_LABEL[domain as Domain] ?? domain;
  return store.enumLabel('domain', domain, fallback);
}

const domainOptions = computed(() => store.enumOptions('domain'));
const statusOptions = computed(() => store.enumOptions('ticketStatus'));
const { onPage, pager, resetPage } = usePager();
const domainFilter = ref<string | undefined>(undefined);
const statusFilter = ref<string | undefined>(undefined);
const open = ref(false);
const currentId = ref('');
const overdueReason = ref('');
const values = reactive<Record<string, string>>({});
const fields = ref<Record<string, string>>({});
const clearance = ref<ClearanceLine[]>([]);
const combo = ref<ComboLine[]>([]);
const remark = ref('');

const current = computed(() =>
  store.db.workOrders.find((item) => item.id === currentId.value),
);

const logs = computed(() => {
  const list = current.value?.logs;
  if (!Array.isArray(list)) {
    return [];
  }
  return list.filter((line) => {
    const text = `${line.action}${line.remark ?? ''}`;
    if (text.includes('按页签拆')) {
      return false;
    }
    if (text.includes('不建补')) {
      return false;
    }
    return true;
  });
});

function openRow(id: string) {
  const record = store.db.workOrders.find((item) => item.id === id);
  if (record) {
    show(record);
  }
}

const sku = computed(() =>
  store.db.productSkus.find((item) => item.code === current.value?.targetCode),
);

const brands = computed(() =>
  store.db.brands.map((item) => ({ label: item.name, value: item.code })),
);

const formGroups = computed(() =>
  sku.value ? store.skuPanes(sku.value.code) : [],
);

const useTemplate = computed(
  () =>
    current.value?.targetType === 'productSku' && formGroups.value.length > 0,
);

const filling = computed(() =>
  current.value ? ['escalated', 'open'].includes(current.value.status) : false,
);

function paneAllowed(paneKey: string) {
  const code = current.value?.targetCode;
  if (!code || !paneKey) {
    return false;
  }
  return store.canFillPane(code, paneKey);
}

const canFillCurrent = computed(() => {
  const order = current.value;
  if (!order || !filling.value || order.kind === 'it') {
    return false;
  }
  if (order.paneKey) {
    return store.canFillPane(order.targetCode, order.paneKey);
  }
  return store.canFillWorkOrder(order.id);
});

const gaps = computed(() =>
  sku.value ? store.supplementGaps(sku.value.code) : [],
);

const supplementGaps = computed(() =>
  gaps.value.filter((item) => item.supplement && paneAllowed(item.key)),
);

const missingKeys = computed(() =>
  supplementGaps.value
    .flatMap((item) => item.missingKeys)
    .filter((key) => !(fields.value[key] ?? '').trim()),
);

const syncKeys = computed(() =>
  gaps.value
    .filter((item) => !item.supplement)
    .flatMap((item) => item.missingKeys),
);

const paneMarks = computed(() => {
  const marks: Record<string, 'done' | 'gap' | 'sync'> = {};
  for (const pane of formGroups.value) {
    const gap = gaps.value.find((item) => item.key === pane.key);
    if (!gap) {
      marks[pane.key] = 'done';
    } else if (gap.supplement) {
      if (paneAllowed(pane.key)) {
        marks[pane.key] = 'gap';
      }
    } else {
      marks[pane.key] = 'sync';
    }
  }
  return marks;
});

const editablePanes = computed(() =>
  formGroups.value
    .filter((item) => paneAllowed(item.key))
    .map((item) => item.key),
);

const editableKeys = computed(() => {
  const keys = new Set<string>();
  for (const pane of formGroups.value) {
    if (!editablePanes.value.includes(pane.key)) {
      continue;
    }
    for (const field of pane.fields) {
      if (!field.auto) {
        keys.add(field.key);
      }
    }
  }
  return [...keys];
});

const activePane = computed(() => current.value?.paneKey || '');

const queryColumns = [
  { key: 'id', label: '单号' },
  { key: 'title', label: '标题' },
  { key: 'domainText', label: '责任域' },
  { key: 'statusText', label: '状态' },
  { key: 'due', label: '时限' },
  { key: 'targetCode', label: '对象' },
];

const rows = computed(() =>
  store.db.workOrders
    .filter((item) => {
      if (domainFilter.value && item.domain !== domainFilter.value) {
        return false;
      }
      if (statusFilter.value && item.status !== statusFilter.value) {
        return false;
      }
      return true;
    })
    .map((item) => ({
      domainText: domainLabel(item.domain),
      due: store.fmt(item.originDueAt),
      id: item.id,
      status: item.status,
      statusText: store.enumLabel(
        'ticketStatus',
        item.status,
        statusLabel[item.status] ?? item.status,
      ),
      targetCode: item.targetCode,
      title: item.title,
    })),
);

const reasonOptions = computed(() =>
  store.db.slaReasons
    .filter((item) => item.enabled)
    .map((item) => ({ label: item.name, value: item.name })),
);

const needReason = computed(() =>
  current.value ? store.orderOverdue(current.value) : false,
);

const statusLabel: Record<string, string> = {
  done: '已完成',
  escalated: '已升级',
  open: '待补录',
  rejected: '已驳回',
  review_domain: '领域审核',
  review_mdm: '主数据复核',
};

function show(record: WorkOrder) {
  currentId.value = record.id;
  remark.value = '';
  overdueReason.value = record.overdueReason ?? '';
  for (const key of Object.keys(values)) {
    delete values[key];
  }
  for (const field of record.fields) {
    values[field.key] = field.value;
  }
  const product = store.db.productSkus.find(
    (item) => item.code === record.targetCode,
  );
  const profile: Record<string, string> = {};
  if (product) {
    Object.assign(profile, product.profile);
    const panes = store.skuPanes(product.code);
    const first = panes.find((item) => item.key !== 'basic');
    if (first) {
      store.ensurePaneSupplement(product.code, first.key);
    }
    for (const pane of panes) {
      for (const field of pane.fields) {
        if (profile[field.key] === undefined) {
          profile[field.key] = '';
        }
      }
    }
    profile.skuCode = product.code;
    profile.skuNameCn = profile.skuNameCn || product.name;
    for (const order of store.db.workOrders) {
      if (order.targetCode !== product.code || order.kind !== 'supplement') {
        continue;
      }
      for (const field of order.fields) {
        if (field.value) {
          profile[field.key] = field.value;
        }
      }
    }
  }
  fields.value = profile;
  clearance.value = (product?.clearanceLines ?? []).map((item) => ({
    ...item,
  }));
  combo.value = (product?.comboLines ?? []).map((item) => ({ ...item }));
  open.value = true;
}

function openOrders() {
  const code = current.value?.targetCode;
  if (!code) {
    return [];
  }
  return store.db.workOrders.filter((item) => {
    if (item.targetCode !== code || item.kind !== 'supplement') {
      return false;
    }
    if (item.status !== 'open' && item.status !== 'escalated') {
      return false;
    }
    if (!item.paneKey) {
      return store.canFillWorkOrder(item.id);
    }
    return store.canFillPane(code, item.paneKey);
  });
}

function payloadOf(order: WorkOrder) {
  const payload: Record<string, string> = {};
  for (const field of order.fields) {
    payload[field.key] = fields.value[field.key] ?? values[field.key] ?? '';
  }
  return payload;
}

function saveFill() {
  if (!useTemplate.value) {
    if (!canFillCurrent.value) {
      message.error('请切换到责任领域身份再补录');
      return;
    }
    const result = store.fillWorkOrder(currentId.value, { ...values });
    if (!result.ok) {
      message.error(result.message);
      return;
    }
    message.success(result.message);
    return;
  }
  const orders = openOrders();
  if (orders.length === 0) {
    message.warning('没有可保存的补录单');
    return;
  }
  for (const order of orders) {
    const result = store.fillWorkOrder(order.id, payloadOf(order));
    if (!result.ok) {
      message.error(result.message);
      return;
    }
  }
  const code = current.value?.targetCode;
  if (code) {
    store.saveSkuTables(code, clearance.value, combo.value);
  }
  message.success('补录已保存');
}

function submitFill() {
  if (!canFillCurrent.value) {
    message.error('请切换到责任领域身份再提交');
    return;
  }
  if (useTemplate.value) {
    const orders = openOrders();
    for (const order of orders) {
      const result = store.fillWorkOrder(order.id, payloadOf(order));
      if (!result.ok) {
        message.error(result.message);
        return;
      }
    }
    const code = current.value?.targetCode;
    if (code) {
      store.saveSkuTables(code, clearance.value, combo.value);
    }
  } else {
    const saved = store.fillWorkOrder(currentId.value, { ...values });
    if (!saved.ok) {
      message.error(saved.message);
      return;
    }
  }
  const result = store.submitWorkOrder(currentId.value, overdueReason.value);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function review(pass: boolean) {
  const result = store.reviewWorkOrder(currentId.value, pass, remark.value);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

watch(
  () => route.query.id,
  (id) => {
    if (!id) {
      return;
    }
    const found = store.db.workOrders.find((item) => item.id === String(id));
    if (found) {
      show(found);
    }
  },
  { immediate: true },
);
</script>

<template>
  <MdmPage title="工单列表">
    <PublishPolicy />
    <Space class="mb-3" wrap>
      <Select
        v-model:value="domainFilter"
        allow-clear
        placeholder="责任域"
        :options="domainOptions"
        style="width: 140px"
      />
      <Select
        v-model:value="statusFilter"
        allow-clear
        placeholder="状态"
        :options="statusOptions"
        style="width: 140px"
      />
    </Space>
    <MdmQuery :columns="queryColumns" :reset-page="resetPage" :rows="rows">
      <template #default="{ rows: shown }">
        <Table
          :data-source="shown"
          :pagination="pager"
          row-key="id"
          @change="onPage"
        >
          <Table.Column data-index="id" title="单号" width="110" />
          <Table.Column data-index="title" title="标题" />
          <Table.Column data-index="domainText" title="责任域" width="120" />
          <Table.Column title="状态" width="120">
            <template #default="{ record }">
              <Tag :color="record.status === 'escalated' ? 'orange' : 'blue'">
                {{ record.statusText }}
              </Tag>
            </template>
          </Table.Column>
          <Table.Column data-index="due" title="时限" width="160" />
          <Table.Column title="操作" width="90">
            <template #default="{ record }">
              <Button type="link" @click="openRow(record.id)">处理</Button>
            </template>
          </Table.Column>
        </Table>
      </template>
    </MdmQuery>

    <ContentDrawer
      v-model:open="open"
      :title="current?.targetCode || current?.title"
    >
      <template v-if="current">
        <Descriptions :column="2" size="small">
          <DescriptionsItem label="单号">{{ current.id }}</DescriptionsItem>
          <DescriptionsItem label="对象">
            {{ current.targetCode }}
          </DescriptionsItem>
          <DescriptionsItem label="当前页签">
            {{ current.paneLabel || current.title }}
          </DescriptionsItem>
          <DescriptionsItem label="SLA">
            {{ current.slaHours }} 小时
          </DescriptionsItem>
        </Descriptions>
        <p v-if="current.kind === 'it'" class="mt-4 leading-7">
          {{ current.title }}。来源记录 {{ current.sourceKey }}，对象
          {{
            current.targetCode
          }}。同步再次失败后生成此单，由主数据运营跟踪。处理来源问题后，回到数据接收再次重试。
        </p>
        <div v-else-if="useTemplate" class="mt-4">
          <SkuForm
            v-model:clearance="clearance"
            v-model:combo="combo"
            v-model:fields="fields"
            :active-key="activePane"
            :brands="brands"
            :editable-keys="editableKeys"
            :editable-panes="editablePanes"
            :groups="formGroups"
            :missing-keys="missingKeys"
            :pane-marks="paneMarks"
            :readonly="editablePanes.length === 0"
            :sync-keys="syncKeys"
          />
        </div>
        <template v-else>
          <div v-for="field in current.fields" :key="field.key" class="mt-3">
            <div class="mb-1 text-sm">{{ field.label }}</div>
            <Input
              v-model:value="values[field.key]"
              :disabled="!canFillCurrent"
            />
          </div>
        </template>
        <FormItem v-if="needReason" class="mt-3" label="超期原因" required>
          <Select
            v-model:value="overdueReason"
            :options="reasonOptions"
            style="width: 240px"
          />
        </FormItem>
        <Space v-if="canFillCurrent || editablePanes.length > 0" class="mt-3">
          <Button @click="saveFill">保存补录</Button>
          <Button v-if="canFillCurrent" type="primary" @click="submitFill">
            提交审核
          </Button>
        </Space>
        <template
          v-if="['review_domain', 'review_mdm'].includes(current.status)"
        >
          <Input.TextArea
            v-model:value="remark"
            class="mt-3"
            placeholder="审核意见"
            :rows="3"
          />
          <Space class="mt-3">
            <Button type="primary" @click="review(true)">通过</Button>
            <Button danger @click="review(false)">驳回</Button>
          </Space>
        </template>
        <Timeline v-if="logs.length > 0" class="mt-4">
          <TimelineItem v-for="line in logs" :key="line.at + line.action">
            {{ store.fmt(line.at) }} {{ line.actor }} {{ line.action }}
            {{ line.remark }}
          </TimelineItem>
        </Timeline>
      </template>
    </ContentDrawer>
  </MdmPage>
</template>
