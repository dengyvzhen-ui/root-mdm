<script lang="ts" setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import { Button, Card, message, Space, Table, Tag } from 'ant-design-vue';

import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const router = useRouter();
const report = computed(() => store.dedupeReport());

function scan() {
  const added = store.scanSuggestions();
  message.success(
    added > 0 ? `新生成 ${added} 条建议，待人工确认` : '没有新的建议',
  );
}
</script>

<template>
  <MdmPage
    description="权威主档之间的重复计入重复主档数。草稿和别名只形成查重建议，确认后才进入变更，不会直接改主档。"
    title="智能查重"
  >
    <Space class="mb-3">
      <Tag :color="report.groups.length === 0 ? 'green' : 'red'">
        重复主档组 {{ report.groups.length }}
      </Tag>
      <Button @click="scan">生成建议</Button>
      <Button type="primary" @click="router.push('/mdm/service/ai')">
        去确认建议
      </Button>
    </Space>
    <Card title="权威主档重复组">
      <Table :data-source="report.groups" :pagination="false" row-key="key">
        <Table.Column data-index="key" title="归并键" />
        <Table.Column title="主码">
          <template #default="{ record }">
            {{ record.codes.join('、') }}
          </template>
        </Table.Column>
      </Table>
    </Card>
    <Card class="mt-4" title="疑似草稿">
      <Table :data-source="report.suspects" :pagination="false" row-key="draft">
        <Table.Column data-index="draft" title="草稿" />
        <Table.Column data-index="master" title="权威主档" />
        <Table.Column data-index="name" title="名称" />
      </Table>
    </Card>
  </MdmPage>
</template>
