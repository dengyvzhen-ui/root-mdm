import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    component: () => import('#/views/mdm/workbench/index.vue'),
    meta: {
      affixTab: true,
      icon: 'lucide:gauge',
      order: -20,
      title: 'mdm.menu.workbench',
    },
    name: 'MdmWorkbench',
    path: '/mdm/workbench',
  },
  {
    component: () => import('#/views/mdm/dashboard/index.vue'),
    meta: {
      icon: 'lucide:chart-column',
      order: -19,
      title: 'mdm.menu.dashboard',
    },
    name: 'MdmDashboard',
    path: '/mdm/dashboard',
  },
  {
    meta: {
      icon: 'lucide:library',
      order: -18,
      title: 'mdm.menu.basic',
    },
    name: 'MdmBasic',
    path: '/mdm/basic',
    children: [
      {
        meta: { icon: 'lucide:folder-tree', title: 'mdm.menu.catConfig' },
        name: 'MdmCatConfig',
        path: '/mdm/basic/cat',
        children: [
          {
            component: () => import('#/views/mdm/basic/type-list.vue'),
            meta: { icon: 'lucide:list', title: 'mdm.menu.typeList' },
            name: 'MdmTypeList',
            path: '/mdm/basic/cat/list',
          },
          {
            component: () => import('#/views/mdm/basic/category-level.vue'),
            meta: { icon: 'lucide:folder', title: 'mdm.menu.cat1' },
            name: 'MdmCatL1',
            path: '/mdm/basic/cat/l1',
          },
          {
            component: () => import('#/views/mdm/basic/category-level.vue'),
            meta: { icon: 'lucide:folder', title: 'mdm.menu.cat2' },
            name: 'MdmCatL2',
            path: '/mdm/basic/cat/l2',
          },
          {
            component: () => import('#/views/mdm/basic/category-level.vue'),
            meta: { icon: 'lucide:folder', title: 'mdm.menu.cat3' },
            name: 'MdmCatL3',
            path: '/mdm/basic/cat/l3',
          },
        ],
      },
      {
        component: () => import('#/views/mdm/basic/product-class.vue'),
        meta: { icon: 'lucide:folders', title: 'mdm.menu.classConfig' },
        name: 'MdmProductClass',
        path: '/mdm/basic/class',
      },
      {
        component: () => import('#/views/mdm/basic/field-elements.vue'),
        meta: { icon: 'lucide:list', title: 'mdm.menu.fieldElement' },
        name: 'MdmFieldElement',
        path: '/mdm/basic/fields',
      },
      {
        component: () => import('#/views/mdm/basic/tags.vue'),
        meta: { icon: 'lucide:tags', title: 'mdm.menu.tags' },
        name: 'MdmTags',
        path: '/mdm/basic/tags',
      },
      {
        component: () => import('#/views/mdm/basic/enums.vue'),
        meta: { icon: 'lucide:list-tree', title: 'mdm.menu.enums' },
        name: 'MdmEnums',
        path: '/mdm/basic/enums',
      },
      {
        component: () => import('#/views/mdm/basic/field-template.vue'),
        meta: {
          icon: 'lucide:layout-template',
          title: 'mdm.menu.fieldTemplate',
        },
        name: 'MdmFieldTemplate',
        path: '/mdm/basic/field-template',
      },
      {
        component: () => import('#/views/mdm/basic/code-rule.vue'),
        meta: { icon: 'lucide:binary', title: 'mdm.menu.codeRule' },
        name: 'MdmCodeRule',
        path: '/mdm/basic/code-rule',
      },
      {
        component: () => import('#/views/mdm/basic/ref-page.vue'),
        meta: { icon: 'lucide:badge', title: 'mdm.menu.brand' },
        name: 'MdmBrand',
        path: '/mdm/basic/brand',
      },
      {
        component: () => import('#/views/mdm/basic/ref-page.vue'),
        meta: { icon: 'lucide:folder-tree', title: 'mdm.menu.category' },
        name: 'MdmCategory',
        path: '/mdm/basic/category',
      },
      {
        component: () => import('#/views/mdm/basic/ref-page.vue'),
        meta: { icon: 'lucide:list-tree', title: 'mdm.menu.attribute' },
        name: 'MdmAttribute',
        path: '/mdm/basic/attribute',
      },
      {
        component: () => import('#/views/mdm/basic/ref-page.vue'),
        meta: { icon: 'lucide:ruler', title: 'mdm.menu.size' },
        name: 'MdmSize',
        path: '/mdm/basic/size',
      },
      {
        component: () => import('#/views/mdm/basic/ref-page.vue'),
        meta: { icon: 'lucide:palette', title: 'mdm.menu.color' },
        name: 'MdmColor',
        path: '/mdm/basic/color',
      },
      {
        component: () => import('#/views/mdm/basic/unit.vue'),
        meta: { icon: 'lucide:scale', title: 'mdm.menu.unit' },
        name: 'MdmUnit',
        path: '/mdm/basic/unit',
      },
      {
        component: () => import('#/views/mdm/basic/matrix.vue'),
        meta: { icon: 'lucide:table', title: 'mdm.menu.matrix' },
        name: 'MdmMatrix',
        path: '/mdm/basic/matrix',
      },
      {
        component: () => import('#/views/mdm/basic/pool.vue'),
        meta: { icon: 'lucide:hash', title: 'mdm.menu.pool' },
        name: 'MdmPool',
        path: '/mdm/basic/pool',
      },
    ],
  },
  {
    meta: {
      icon: 'lucide:package',
      order: -16,
      title: 'mdm.menu.product',
    },
    name: 'MdmProduct',
    path: '/mdm/product',
    children: [
      {
        component: () => import('#/views/mdm/product/sku-type.vue'),
        meta: {
          hideInMenu: true,
          icon: 'lucide:folder-tree',
          title: 'mdm.menu.skuType',
        },
        name: 'MdmSkuType',
        path: '/mdm/product/type',
      },
      {
        component: () => import('#/views/mdm/product/wizard.vue'),
        meta: {
          createKind: 'product',
          icon: 'lucide:plus-square',
          title: 'mdm.menu.wizard',
        },
        name: 'MdmWizard',
        path: '/mdm/product/wizard',
      },
      {
        component: () => import('#/views/mdm/product/spu.vue'),
        meta: { icon: 'lucide:boxes', title: 'mdm.menu.spu' },
        name: 'MdmSpu',
        path: '/mdm/product/spu',
      },
      {
        component: () => import('#/views/mdm/product/psku.vue'),
        meta: { icon: 'lucide:barcode', title: 'mdm.menu.psku' },
        name: 'MdmPsku',
        path: '/mdm/product/psku',
      },
      {
        component: () => import('#/views/mdm/product/ssku.vue'),
        meta: { icon: 'lucide:truck', title: 'mdm.menu.ssku' },
        name: 'MdmSsku',
        path: '/mdm/product/ssku',
      },
      {
        component: () => import('#/views/mdm/product/msku.vue'),
        meta: {
          hideInMenu: true,
          icon: 'lucide:store',
          title: 'mdm.menu.msku',
        },
        name: 'MdmMsku',
        path: '/mdm/product/msku',
      },
      {
        component: () => import('#/views/mdm/product/alias.vue'),
        meta: { icon: 'lucide:unlink', title: 'mdm.menu.alias' },
        name: 'MdmAlias',
        path: '/mdm/product/alias',
      },
      {
        component: () => import('#/views/mdm/product/derive.vue'),
        meta: { icon: 'lucide:git-branch', title: 'mdm.menu.derive' },
        name: 'MdmDerive',
        path: '/mdm/product/derive',
      },
      {
        component: () => import('#/views/mdm/product/relations.vue'),
        meta: { icon: 'lucide:network', title: 'mdm.menu.relations' },
        name: 'MdmRelations',
        path: '/mdm/product/relations',
      },
      {
        component: () => import('#/views/mdm/product/control.vue'),
        meta: { icon: 'lucide:shield', title: 'mdm.menu.control' },
        name: 'MdmControl',
        path: '/mdm/product/control',
      },
      {
        component: () => import('#/views/mdm/product/dedupe.vue'),
        meta: {
          hideInMenu: true,
          icon: 'lucide:scan-search',
          title: 'mdm.menu.dedupe',
        },
        name: 'MdmDedupe',
        path: '/mdm/product/dedupe',
      },
      {
        meta: { icon: 'lucide:library', title: 'mdm.menu.productBasic' },
        name: 'MdmProductBasic',
        path: '/mdm/product/basic',
        children: [
          {
            component: () => import('#/views/mdm/basic/scoped-tree.vue'),
            meta: { icon: 'lucide:folder-tree', title: 'mdm.menu.typeManage' },
            name: 'MdmProductTypeTree',
            path: '/mdm/product/basic/type',
          },
          {
            component: () => import('#/views/mdm/basic/scoped-tree.vue'),
            meta: { icon: 'lucide:folders', title: 'mdm.menu.classManage' },
            name: 'MdmProductClassTree',
            path: '/mdm/product/basic/class',
          },
        ],
      },
    ],
  },
  {
    meta: {
      icon: 'lucide:boxes',
      order: -15,
      title: 'mdm.menu.material',
    },
    name: 'MdmMaterial',
    path: '/mdm/material',
    children: [
      {
        component: () => import('#/views/mdm/product/wizard.vue'),
        meta: {
          createKind: 'material',
          icon: 'lucide:plus-square',
          title: 'mdm.menu.materialCreate',
        },
        name: 'MdmMaterialCreate',
        path: '/mdm/material/create',
      },
      {
        component: () => import('#/views/mdm/material/list.vue'),
        meta: { icon: 'lucide:list', title: 'mdm.menu.materialList' },
        name: 'MdmMaterialList',
        path: '/mdm/material/list',
      },
      {
        meta: { icon: 'lucide:library', title: 'mdm.menu.materialBasic' },
        name: 'MdmMaterialBasic',
        path: '/mdm/material/basic',
        children: [
          {
            component: () => import('#/views/mdm/basic/scoped-tree.vue'),
            meta: { icon: 'lucide:folder-tree', title: 'mdm.menu.typeManage' },
            name: 'MdmMaterialTypeTree',
            path: '/mdm/material/basic/type',
          },
          {
            component: () => import('#/views/mdm/basic/scoped-tree.vue'),
            meta: { icon: 'lucide:folders', title: 'mdm.menu.classManage' },
            name: 'MdmMaterialClassTree',
            path: '/mdm/material/basic/class',
          },
        ],
      },
    ],
  },
  {
    meta: {
      icon: 'lucide:stamp',
      order: -14,
      title: 'mdm.menu.approval',
    },
    name: 'MdmApproval',
    path: '/mdm/approval',
    children: [
      {
        component: () => import('#/views/mdm/approval/orders.vue'),
        meta: { icon: 'lucide:inbox', title: 'mdm.menu.inbox' },
        name: 'MdmInbox',
        path: '/mdm/approval/inbox',
      },
      {
        component: () => import('#/views/mdm/approval/orders.vue'),
        meta: { icon: 'lucide:file-diff', title: 'mdm.menu.changes' },
        name: 'MdmChanges',
        path: '/mdm/approval/changes',
      },
      {
        component: () => import('#/views/mdm/approval/flows.vue'),
        meta: { icon: 'lucide:workflow', title: 'mdm.menu.flows' },
        name: 'MdmFlows',
        path: '/mdm/approval/flows',
      },
    ],
  },
  {
    meta: {
      icon: 'lucide:clipboard-list',
      order: -12,
      title: 'mdm.menu.ticket',
    },
    name: 'MdmTicket',
    path: '/mdm/ticket',
    children: [
      {
        component: () => import('#/views/mdm/ticket/list.vue'),
        meta: { icon: 'lucide:list-checks', title: 'mdm.menu.tickets' },
        name: 'MdmTickets',
        path: '/mdm/ticket/list',
      },
      {
        component: () => import('#/views/mdm/ticket/board.vue'),
        meta: { icon: 'lucide:kanban', title: 'mdm.menu.board' },
        name: 'MdmBoard',
        path: '/mdm/ticket/board',
      },
    ],
  },
  {
    meta: {
      icon: 'lucide:share-2',
      order: -10,
      title: 'mdm.menu.sync',
    },
    name: 'MdmSync',
    path: '/mdm/sync',
    children: [
      {
        component: () => import('#/views/mdm/sync/inbound.vue'),
        meta: { icon: 'lucide:download', title: 'mdm.menu.inbound' },
        name: 'MdmInbound',
        path: '/mdm/sync/inbound',
      },
      {
        component: () => import('#/views/mdm/sync/tasks.vue'),
        meta: { icon: 'lucide:send', title: 'mdm.menu.distribute' },
        name: 'MdmDistribute',
        path: '/mdm/sync/distribute',
      },
      {
        component: () => import('#/views/mdm/sync/tasks.vue'),
        meta: {
          hideInMenu: true,
          icon: 'lucide:receipt',
          title: 'mdm.menu.receipt',
        },
        name: 'MdmReceipt',
        path: '/mdm/sync/receipt',
      },
      {
        component: () => import('#/views/mdm/sync/sla.vue'),
        meta: { icon: 'lucide:timer', title: 'mdm.menu.sla' },
        name: 'MdmSla',
        path: '/mdm/sync/sla',
      },
    ],
  },
  {
    meta: {
      icon: 'lucide:sparkles',
      order: -8,
      title: 'mdm.menu.service',
    },
    name: 'MdmService',
    path: '/mdm/service',
    children: [
      {
        component: () => import('#/views/mdm/open/console.vue'),
        meta: { icon: 'lucide:search', title: 'mdm.menu.console' },
        name: 'MdmConsole',
        path: '/mdm/service/console',
      },
      {
        component: () => import('#/views/mdm/service/dedupe.vue'),
        meta: { icon: 'lucide:scan-search', title: 'mdm.menu.dedupe' },
        name: 'MdmServiceDedupe',
        path: '/mdm/service/dedupe',
      },
      {
        component: () => import('#/views/mdm/service/rational.vue'),
        meta: { icon: 'lucide:list-checks', title: 'mdm.menu.rational' },
        name: 'MdmRational',
        path: '/mdm/service/rational',
      },
      {
        component: () => import('#/views/mdm/service/quality.vue'),
        meta: { icon: 'lucide:shield-check', title: 'mdm.menu.quality' },
        name: 'MdmQuality',
        path: '/mdm/service/quality',
      },
      {
        component: () => import('#/views/mdm/ai/index.vue'),
        meta: { hideInMenu: true, icon: 'lucide:bot', title: 'mdm.menu.ai' },
        name: 'MdmAi',
        path: '/mdm/service/ai',
      },
    ],
  },
  {
    component: () => import('#/views/mdm/audit/index.vue'),
    meta: {
      icon: 'lucide:scroll-text',
      order: -6,
      title: 'mdm.menu.audit',
    },
    name: 'MdmAudit',
    path: '/mdm/audit',
  },
  {
    meta: {
      icon: 'lucide:settings',
      order: -4,
      title: 'mdm.menu.settings',
    },
    name: 'MdmSettings',
    path: '/mdm/settings',
    children: [
      {
        component: () => import('#/views/mdm/settings/menus.vue'),
        meta: { icon: 'lucide:menu', title: 'mdm.menu.menuAccess' },
        name: 'MdmMenuAccess',
        path: '/mdm/settings/menus',
      },
    ],
  },
];

export default routes;
