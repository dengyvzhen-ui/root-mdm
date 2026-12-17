<script lang="ts" setup>
import { Button, Card, message, Space, Tag } from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();

const typeLabel = {
  classify: '归类',
  dedupe: '查重',
  risk: '风险',
};

function scan() {
  const added = store.scanSuggestions();
  message.success(added > 0 ? `新生成 ${added} 条建议` : '没有新的建议');
}

function accept(id: string) {
  const result = store.acceptSuggestion(id);
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}

function reject(id: string) {
  const result = store.rejectSuggestion(id, '本次不采纳');
  if (!result.ok) {
    message.error(result.message);
    return;
  }
  message.success(result.message);
}
</script>

<template>
  <MdmPage
    description="查重、归类和风险识别只输出建议。人工确认后进入变更单，审批通过才回写主档。建议来源记在日志里。"
    title="AI 建议"
  >
    <Button class="mb-3" @click="scan">重新扫描</Button>
    <div class="grid gap-3">
      <Card v-for="item in store.db.suggestions" :key="item.id" size="small">
        <div class="flex flex-wrap items-center gap-2">
          <Tag color="purple">{{ typeLabel[item.type] }}</Tag>
          <span class="font-medium">{{ item.title }}</span>
          <Tag>
            {{
              item.status === 'pending'
                ? '待确认'
                : item.status === 'accepted'
                  ? '已转入变更'
                  : '已驳回'
            }}
          </Tag>
        </div>
        <p class="mt-2 text-sm leading-6">{{ item.detail }}</p>
        <Space v-if="item.status === 'pending'" class="mt-2">
          <Button type="primary" @click="accept(item.id)">
            确认并进入变更
          </Button>
          <Button @click="reject(item.id)">不采纳</Button>
        </Space>
      </Card>
    </div>
  </MdmPage>
</template>
