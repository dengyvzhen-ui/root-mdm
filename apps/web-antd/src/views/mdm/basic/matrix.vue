<script lang="ts" setup>
import type { Domain } from '#/mdm/types';

import { Table, Tag } from 'ant-design-vue';

import { DOMAIN_LABEL, FIELD_OWNER } from '#/mdm/constants';

import MdmPage from '../components/MdmPage.vue';

function domainLabel(domain: string) {
  return DOMAIN_LABEL[domain as Domain] ?? domain;
}
</script>

<template>
  <MdmPage
    description="同一字段只有一个主写方。变更按这个归属会签，缺项按这个归属拆工单。字段级清单仍会在 M0 与各域会签后补齐，这里先落方案里的核心字段。"
    title="字段归属"
  >
    <Table :data-source="FIELD_OWNER" :pagination="false" row-key="key">
      <Table.Column data-index="object" title="对象" width="160" />
      <Table.Column data-index="label" title="字段" width="140" />
      <Table.Column data-index="key" title="键" width="140" />
      <Table.Column title="责任域" width="140">
        <template #default="{ record }">
          <Tag color="blue">{{ domainLabel(record.domain) }}</Tag>
        </template>
      </Table.Column>
      <Table.Column data-index="writer" title="主写方" />
      <Table.Column title="建码必填" width="110">
        <template #default="{ record }">
          {{ record.required ? '是' : '否' }}
        </template>
      </Table.Column>
    </Table>
  </MdmPage>
</template>
