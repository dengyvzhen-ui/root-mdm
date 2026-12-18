<script lang="ts" setup>
import type { RouteRecordRaw } from 'vue-router';

import type { NotificationItem } from '@vben/layouts';

import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import { AuthenticationLoginExpiredModal } from '@vben/common-ui';
import { VBEN_DOC_URL, VBEN_GITHUB_URL } from '@vben/constants';
import { useWatermark } from '@vben/hooks';
import { BookOpenText, CircleHelp, SvgGithubIcon } from '@vben/icons';
import {
  BasicLayout,
  LockScreen,
  Notification,
  UserDropdown,
} from '@vben/layouts';
import { preferences, usePreferences } from '@vben/preferences';
import { useAccessStore, useUserStore } from '@vben/stores';
import { generateMenus, openWindow } from '@vben/utils';

import { $t } from '#/locales';
import { ensureMasterData } from '#/mdm/basic-tree';
import { ensureLifeConfig } from '#/mdm/lifecycle-config';
import { ensurePhase } from '#/mdm/phase';
import { useMdmStore } from '#/mdm/store';
import { useAuthStore } from '#/store';
import LoginForm from '#/views/_core/authentication/login.vue';
import ActorBar from '#/views/mdm/components/ActorBar.vue';

const mdmStore = useMdmStore();
ensureLifeConfig(mdmStore.db);
ensureMasterData(mdmStore.db);
ensurePhase(mdmStore.db);
let publishTimer = 0;
onMounted(() => {
  publishTimer = window.setInterval(() => {
    mdmStore.runScheduledPublish(false);
    mdmStore.scanSuggestions();
    mdmStore.scanQuality();
  }, 60_000);
  mdmStore.scanSuggestions();
  mdmStore.scanQuality();
});
onUnmounted(() => {
  window.clearInterval(publishTimer);
});
const hiddenNoticeIds = ref<string[]>([]);
const notifications = computed<NotificationItem[]>(() =>
  mdmStore.headerNotices
    .filter((item) => !hiddenNoticeIds.value.includes(item.id))
    .map((item) => ({
      avatar: preferences.app.defaultAvatar,
      date: item.date,
      id: item.id,
      isRead: false,
      link: item.link,
      message: item.message,
      title: item.title,
    })),
);

const router = useRouter();
const userStore = useUserStore();
const authStore = useAuthStore();
const accessStore = useAccessStore();
const { destroyWatermark, updateWatermark } = useWatermark();
const { isDark } = usePreferences();
const showDot = computed(() =>
  notifications.value.some((item) => !item.isRead),
);

function overlayHidden(
  routes: RouteRecordRaw[],
  hidden: Set<string>,
): RouteRecordRaw[] {
  return routes.map((route) => {
    const hiddenHere =
      Boolean(route.meta?.hideInMenu) || hidden.has(route.path);
    const next = {
      ...route,
      meta: {
        ...route.meta,
        hideInMenu: hiddenHere,
      },
    } as RouteRecordRaw;
    if (route.children) {
      return {
        ...next,
        children: overlayHidden(route.children, hidden),
      };
    }
    return next;
  });
}

const hiddenMenuKey = computed(() => (mdmStore.db.hiddenMenus ?? []).join('|'));

watch(
  [() => accessStore.isAccessChecked, hiddenMenuKey],
  () => {
    if (!accessStore.isAccessChecked || accessStore.accessRoutes.length === 0) {
      return;
    }
    const hidden = new Set(mdmStore.db.hiddenMenus);
    accessStore.setAccessMenus(
      generateMenus(overlayHidden(accessStore.accessRoutes, hidden), router),
    );
  },
  { immediate: true },
);

const menus = computed(() => [
  {
    handler: () => {
      router.push({ name: 'Profile' });
    },
    icon: 'lucide:user',
    text: $t('page.auth.profile'),
  },
  {
    handler: () => {
      openWindow(VBEN_DOC_URL, {
        target: '_blank',
      });
    },
    icon: BookOpenText,
    text: $t('ui.widgets.document'),
  },
  {
    handler: () => {
      openWindow(VBEN_GITHUB_URL, {
        target: '_blank',
      });
    },
    icon: SvgGithubIcon,
    text: 'GitHub',
  },
  {
    handler: () => {
      openWindow(`${VBEN_GITHUB_URL}/issues`, {
        target: '_blank',
      });
    },
    icon: CircleHelp,
    text: $t('ui.widgets.qa'),
  },
]);

const avatar = computed(() => {
  return userStore.userInfo?.avatar ?? preferences.app.defaultAvatar;
});

async function handleLogout() {
  await authStore.logout(false);
}

function hideNotice(id: number | string) {
  const key = String(id);
  if (!hiddenNoticeIds.value.includes(key)) {
    hiddenNoticeIds.value.push(key);
  }
}

function handleNoticeClear() {
  hiddenNoticeIds.value = mdmStore.headerNotices.map((item) => item.id);
}

function markRead(id: number | string) {
  hideNotice(id);
}

function remove(id: number | string) {
  hideNotice(id);
}

function handleMakeAll() {
  handleNoticeClear();
}

const viewAll = () => {};

const handleClick = (item: NotificationItem) => {
  // 如果通知项有链接，点击时跳转
  if (item.link) {
    navigateTo(item.link, item.query, item.state);
  }
};

function navigateTo(
  link: string,
  query?: Record<string, any>,
  state?: Record<string, any>,
) {
  if (link.startsWith('http://') || link.startsWith('https://')) {
    // 外部链接，在新标签页打开
    window.open(link, '_blank');
  } else {
    // 内部路由链接，支持 query 参数和 state
    router.push({
      path: link,
      query: query || {},
      state,
    });
  }
}

watch(
  () => ({
    enable: preferences.app.watermark,
    content: preferences.app.watermarkContent,
    isDark: isDark.value,
  }),
  async ({ enable, content, isDark: isDarkValue }) => {
    if (enable) {
      const watermarkColor = isDarkValue
        ? 'rgba(255, 255, 255, 0.12)'
        : 'rgba(0, 0, 0, 0.12)';

      await updateWatermark({
        advancedStyle: {
          colorStops: [
            {
              color: watermarkColor,
              offset: 0,
            },
            {
              color: watermarkColor,
              offset: 1,
            },
          ],
          type: 'linear',
        },
        content:
          content ||
          `${userStore.userInfo?.username} - ${userStore.userInfo?.realName}`,
      });
    } else {
      destroyWatermark();
    }
  },
  {
    immediate: true,
  },
);
</script>

<template>
  <BasicLayout @clear-preferences-and-logout="handleLogout">
    <template #header-right-200>
      <ActorBar />
    </template>
    <template #user-dropdown>
      <UserDropdown
        :avatar
        :menus
        :text="userStore.userInfo?.realName"
        description="商品中心演示"
        tag-text="主数据"
        @logout="handleLogout"
        @clear-preferences-and-logout="handleLogout"
      />
    </template>
    <template #notification>
      <Notification
        :dot="showDot"
        :notifications="notifications"
        @clear="handleNoticeClear"
        @read="(item) => item.id && markRead(item.id)"
        @remove="(item) => item.id && remove(item.id)"
        @make-all="handleMakeAll"
        @on-click="handleClick"
        @view-all="viewAll"
      />
    </template>
    <template #extra>
      <AuthenticationLoginExpiredModal
        v-model:open="accessStore.loginExpired"
        :avatar
      >
        <LoginForm />
      </AuthenticationLoginExpiredModal>
    </template>
    <template #lock-screen>
      <LockScreen :avatar @to-login="handleLogout" />
    </template>
  </BasicLayout>
</template>
