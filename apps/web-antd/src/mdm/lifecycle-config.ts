import type { CenterLifecycle, DomainLifeStatus, LifeSystem } from './types';

export const LIFE_SYSTEMS: Array<{ key: LifeSystem; label: string }> = [
  { key: 'rd', label: 'PLM' },
  { key: 'supply', label: '供应链' },
  { key: 'erp', label: 'ERP' },
  { key: 'sales', label: '销售' },
  { key: 'purchase', label: '采购' },
  { key: 'material', label: '物料' },
];

export interface LifeCatalogItem {
  centerCode: string;
  code: string;
  name: string;
  remark: string;
}

export const LIFE_CATALOG: Record<LifeSystem, LifeCatalogItem[]> = {
  erp: [
    { centerCode: 'on_sale', code: 'ERP-ACTIVE', name: '正常', remark: '' },
    { centerCode: 'clearance', code: 'ERP-HOLD', name: '冻结', remark: '' },
    { centerCode: 'delisted', code: 'ERP-STOP', name: '停用', remark: '' },
    {
      centerCode: 'pending_shelf',
      code: 'ERP-NEW',
      name: '未启用',
      remark: '',
    },
  ],
  material: [
    { centerCode: 'on_sale', code: 'MAT-USE', name: '在用', remark: '' },
    { centerCode: 'pending_shelf', code: 'MAT-TRY', name: '试制', remark: '' },
    { centerCode: 'clearance', code: 'MAT-CLEAR', name: '清库', remark: '' },
    { centerCode: 'delisted', code: 'MAT-STOP', name: '停用', remark: '' },
  ],
  purchase: [
    { centerCode: 'on_sale', code: 'PUR-ON', name: '可采购', remark: '' },
    { centerCode: 'clearance', code: 'PUR-OFF', name: '不可采购', remark: '' },
    { centerCode: 'delisted', code: 'PUR-BAN', name: '禁止下单', remark: '' },
    {
      centerCode: 'pending_shelf',
      code: 'PUR-WAIT',
      name: '待启用',
      remark: '',
    },
  ],
  rd: [
    {
      centerCode: 'pending_shelf',
      code: 'RD-DESIGN',
      name: '设计中',
      remark: '',
    },
    { centerCode: 'pending_shelf', code: 'RD-TRIAL', name: '试产', remark: '' },
    { centerCode: 'on_sale', code: 'RD-LAUNCH', name: '试产上市', remark: '' },
    { centerCode: 'clearance', code: 'RD-CLEAR', name: '清仓中', remark: '' },
    {
      centerCode: 'marketing_end',
      code: 'RD-MKTEND',
      name: '营销终止',
      remark: '',
    },
    {
      centerCode: 'delisted',
      code: 'RD-TO-DELIST',
      name: '营销终止转退市',
      remark: '',
    },
    {
      centerCode: 'clearance',
      code: 'RD-EOP',
      name: 'EOP 停产',
      remark: '待确认。PLM 尚未单列该枚举，映射清仓中按过渡态占位',
    },
    {
      centerCode: 'marketing_end',
      code: 'RD-EOM',
      name: 'EOM 营销终止',
      remark: '',
    },
    {
      centerCode: 'delisted',
      code: 'RD-EOL',
      name: 'EOL 生命周期终止',
      remark: '',
    },
    { centerCode: 'cancelled', code: 'RD-CANCEL', name: '已取消', remark: '' },
  ],
  sales: [
    { centerCode: 'on_sale', code: 'SAL-ON', name: '可上架', remark: '' },
    {
      centerCode: 'pending_shelf',
      code: 'SAL-OFF',
      name: '不可上架',
      remark: '',
    },
    {
      centerCode: 'clearance',
      code: 'SAL-CLEAR',
      name: '清仓可售',
      remark: '',
    },
    {
      centerCode: 'marketing_end',
      code: 'SAL-STOP',
      name: '停止投放',
      remark: '',
    },
    { centerCode: 'delisted', code: 'SAL-BAN', name: '禁售', remark: '' },
  ],
  supply: [
    { centerCode: 'on_sale', code: 'SUP-ON', name: '可履约', remark: '' },
    {
      centerCode: 'pending_shelf',
      code: 'SUP-WAIT',
      name: '待启用',
      remark: '',
    },
    { centerCode: 'clearance', code: 'SUP-HOLD', name: '停止补货', remark: '' },
    { centerCode: 'delisted', code: 'SUP-BAN', name: '禁止下单', remark: '' },
  ],
};

export function centerLifecycleSeed(): CenterLifecycle[] {
  return [
    {
      allowBulk: false,
      allowPurchase: false,
      allowReplenish: false,
      allowSale: false,
      builtin: true,
      code: 'pending_shelf',
      name: '待上架',
      no: 1,
      rule: '不得开卖、不得下大货单',
      statusCode: '',
    },
    {
      allowBulk: true,
      allowPurchase: true,
      allowReplenish: true,
      allowSale: true,
      builtin: true,
      code: 'on_sale',
      name: '在销售',
      no: 2,
      rule: '正常销售',
      statusCode: '',
    },
    {
      allowBulk: false,
      allowPurchase: false,
      allowReplenish: false,
      allowSale: true,
      builtin: true,
      code: 'clearance',
      name: '清仓中',
      no: 3,
      rule: '停止补货、允许销售',
      statusCode: 'EOP',
    },
    {
      allowBulk: false,
      allowPurchase: false,
      allowReplenish: false,
      allowSale: false,
      builtin: true,
      code: 'delisted',
      name: '已退市',
      no: 4,
      rule: '禁止下单',
      statusCode: 'EOL',
    },
    {
      allowBulk: false,
      allowPurchase: false,
      allowReplenish: false,
      allowSale: false,
      builtin: true,
      code: 'marketing_end',
      name: '营销终止',
      no: 5,
      rule: '停止营销投放；转退市后进入已退市(4)',
      statusCode: 'EOM',
    },
    {
      allowBulk: false,
      allowPurchase: false,
      allowReplenish: false,
      allowSale: false,
      builtin: true,
      code: 'cancelled',
      name: '已取消',
      no: 0,
      rule: '异常终止态',
      statusCode: '',
    },
  ];
}

export function domainLifeSeed(syncedAt = ''): DomainLifeStatus[] {
  const rows: DomainLifeStatus[] = [];
  for (const system of LIFE_SYSTEMS) {
    for (const item of LIFE_CATALOG[system.key]) {
      rows.push({
        centerCode: item.centerCode,
        code: item.code,
        id: `${system.key}:${item.code}`,
        name: item.name,
        origin: 'sync',
        remark: item.remark,
        syncedAt,
        system: system.key,
      });
    }
  }
  return rows;
}

function ensureGa(rows: CenterLifecycle[] | undefined) {
  if (!Array.isArray(rows)) {
    return;
  }
  if (rows.some((item) => item.code === 'GA' || item.statusCode === 'GA')) {
    return;
  }
  let no = 6;
  if (rows.some((item) => item.no === no)) {
    no = Math.max(...rows.map((item) => item.no)) + 1;
  }
  rows.push({
    allowBulk: true,
    allowPurchase: true,
    allowReplenish: true,
    allowSale: true,
    builtin: false,
    code: 'GA',
    name: '通用可用',
    no,
    rule: '市场上通用可售（允许销售）',
    statusCode: 'GA',
  });
}

const NORM_CODE: Record<string, string> = {
  clearance: 'EOP',
  delisted: 'EOL',
  marketing_end: 'EOM',
};

export function ensureLifeConfig(db: {
  centerLifecycles?: CenterLifecycle[];
  domainLifeStatuses?: DomainLifeStatus[];
}) {
  if (!Array.isArray(db.centerLifecycles) || db.centerLifecycles.length === 0) {
    db.centerLifecycles = centerLifecycleSeed();
  } else {
    for (const row of db.centerLifecycles) {
      if (typeof row.allowPurchase !== 'boolean') {
        row.allowPurchase = row.code === 'on_sale';
      }
      if (typeof row.statusCode !== 'string') {
        row.statusCode = NORM_CODE[row.code] ?? '';
      }
    }
  }
  ensureGa(db.centerLifecycles);
  if (!Array.isArray(db.domainLifeStatuses)) {
    db.domainLifeStatuses = domainLifeSeed();
    return;
  }
  const have = new Set(
    db.domainLifeStatuses.map((item) => `${item.system}:${item.code}`),
  );
  for (const row of domainLifeSeed()) {
    if (!have.has(`${row.system}:${row.code}`)) {
      db.domainLifeStatuses.push(row);
    }
  }
}

export function lifeSystemLabel(system: LifeSystem) {
  return LIFE_SYSTEMS.find((item) => item.key === system)?.label ?? system;
}
