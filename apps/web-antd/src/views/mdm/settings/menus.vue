<script lang="ts" setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import { message, Switch, Table, Tag } from 'ant-design-vue';

import { $t } from '#/locales';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const router = useRouter();

const rows = computed(() =>
  router
    .getRoutes()
    .filter(
      (item) =>
        item.path.startsWith('/mdm/') &&
        item.meta?.title &&
        item.meta.hideInMenu !== true &&
        (item.children?.length ?? 0) === 0,
    )
    .map((item) => ({
      path: item.path,
      title: String(item.meta?.title ?? item.path),
    }))
    .toSorted((a, b) => a.path.localeCompare(b.path)),
);

function shown(path: string) {
  return !(store.db.hiddenMenus ?? []).includes(path);
}

function locked(path: string) {
  return path === '/mdm/settings/menus';
}

function toggle(path: string, visible: boolean) {
  const result = store.setMenuHidden(path, !visible);
  if (!result.ok) {
    message.warning(result.message);
  }
}

function label(key: string) {
  return key.startsWith('mdm.') ? $t(key) : key;
}
</script>

<template>
  <MdmPage title="菜单权限">
    <Table :data-source="rows" :pagination="false" row-key="path">
      <Table.Column title="菜单" width="220">
        <template #default="{ record }">
          {{ label(record.title) }}
        </template>
      </Table.Column>
      <Table.Column data-index="path" title="路径" />
      <Table.Column title="显示" width="140">
        <template #default="{ record }">
          <Tag v-if="locked(record.path)" color="blue"> 始终显示 </Tag>
          <Switch
            v-else
            :checked="shown(record.path)"
            checked-children="显示"
            un-checked-children="隐藏"
            @change="(value) => toggle(record.path, Boolean(value))"
          />
        </template>
      </Table.Column>
    </Table>
  </MdmPage>
</template>
