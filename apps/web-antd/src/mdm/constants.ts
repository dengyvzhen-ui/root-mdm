import type { Domain, Lifecycle } from './types';

export interface Actor {
  domain: Domain;
  id: string;
  name: string;
  role: string;
}

export const SCHEMA_VERSION = 10;

export function defaultActorId(domain: Domain) {
  return ACTORS.find((item) => item.domain === domain)?.id ?? 'mdm';
}

export const ACTORS: Actor[] = [
  { domain: 'mdm', id: 'mdm', name: '陈航', role: '主数据运营' },
  { domain: 'rd', id: 'rd', name: '吴迪', role: '产研' },
  { domain: 'supply', id: 'supply', name: '林晓', role: '供应链' },
  { domain: 'purchase', id: 'purchase', name: '周琪', role: '采购' },
  { domain: 'quality', id: 'quality', name: '苏敏', role: '质量' },
  { domain: 'sales', id: 'sales', name: '赵磊', role: '销售' },
  { domain: 'finance', id: 'finance', name: '何清', role: '财务关务' },
];

export const DOMAIN_LABEL: Record<Domain, string> = {
  finance: '财务关务',
  mdm: '主数据运营',
  purchase: '采购',
  quality: '质量',
  rd: '产研',
  sales: '销售',
  supply: '供应链',
};

export const LIFECYCLE_META: Record<
  Lifecycle,
  { color: string; label: string; value: number }
> = {
  cancelled: { color: 'default', label: '已取消', value: 0 },
  clearance: { color: 'orange', label: '清仓中', value: 3 },
  delisted: { color: 'red', label: '已退市', value: 4 },
  marketing_end: { color: 'purple', label: '营销终止', value: 5 },
  on_sale: { color: 'green', label: '在销售', value: 2 },
  pending_shelf: { color: 'gold', label: '待上架', value: 1 },
};

export const PLM_STATUSES = [
  '设计中',
  '试产',
  '试产上市',
  '退市上市',
  '清仓中',
  '营销终止',
  '已退市',
  '已取消',
];

export const DOWNSTREAMS = ['WMS', '电商中台', '关务'] as const;

export const TARGETS = {
  complete: 0.98,
  consistency: 0.99,
  cover: 1,
  dup: 0,
  online: 1,
  receipt: 0.95,
  sla: 0.9,
};

export const SLA_HOURS: Record<Domain, number> = {
  finance: 72,
  mdm: 24,
  purchase: 24,
  quality: 48,
  rd: 24,
  sales: 24,
  supply: 24,
};

export const FIELD_OWNER: Array<{
  domain: Domain;
  key: string;
  label: string;
  object: string;
  required: boolean;
  writer: string;
}> = [
  {
    domain: 'rd',
    key: 'name',
    label: '商品名称',
    object: '产品 SKU',
    required: true,
    writer: '产研 / 非产研建码人',
  },
  {
    domain: 'rd',
    key: 'spec',
    label: '规格',
    object: '产品 SKU',
    required: true,
    writer: '产研 / 供应链',
  },
  {
    domain: 'rd',
    key: 'brandCode',
    label: '品牌',
    object: 'SPU',
    required: true,
    writer: '基础资料引用，产研定稿',
  },
  {
    domain: 'rd',
    key: 'categoryCode',
    label: '类目',
    object: 'SPU',
    required: true,
    writer: '基础资料引用，产研定稿',
  },
  {
    domain: 'mdm',
    key: 'gtin',
    label: 'GTIN',
    object: '产品 SKU',
    required: true,
    writer: '主数据运营',
  },
  {
    domain: 'finance',
    key: 'hsCode',
    label: '关务归类',
    object: '产品 SKU',
    required: true,
    writer: '财务关务',
  },
  {
    domain: 'quality',
    key: 'certRefs',
    label: '认证引用',
    object: '产品 SKU',
    required: true,
    writer: 'QMS 录入，商品中心只读引用',
  },
  {
    domain: 'sales',
    key: 'channelHint',
    label: '建议销售渠道',
    object: '产品 SKU',
    required: false,
    writer: '销售',
  },
  {
    domain: 'supply',
    key: 'supplierName',
    label: '供应商',
    object: '供货信息',
    required: true,
    writer: '供应链',
  },
  {
    domain: 'supply',
    key: 'boxSpec',
    label: '箱规',
    object: '供货信息',
    required: true,
    writer: '供应链',
  },
  {
    domain: 'purchase',
    key: 'quote',
    label: '报价',
    object: '供货信息',
    required: true,
    writer: '采购',
  },
  {
    domain: 'supply',
    key: 'uom',
    label: '计量单位',
    object: '供货信息',
    required: true,
    writer: '供应链，引用计量单位',
  },
  {
    domain: 'sales',
    key: 'bizStatus',
    label: '业务状态',
    object: '供货信息',
    required: false,
    writer: '本域维护，不回写生命周期',
  },
];

export function actorById(id: string): Actor {
  const found = ACTORS.find((item) => item.id === id);
  if (found) {
    return found;
  }
  const fallback = ACTORS[0];
  if (fallback) {
    return fallback;
  }
  return {
    domain: 'mdm',
    id: 'mdm',
    name: '主数据运营',
    role: '主数据运营',
  };
}

export const GOVERNANCE_META: Record<string, { color: string; label: string }> =
  {
    active: { color: 'green', label: '已生效' },
    approving: { color: 'blue', label: '审批中' },
    draft: { color: 'default', label: '草稿' },
    rejected: { color: 'red', label: '已驳回' },
  };

export const ALIAS_LABEL: Record<string, string> = {
  channel: '渠道码',
  history: '历史码',
  platform: '平台码',
  plm: 'PLM 码',
};
