import type { Domain, Lifecycle, ProductSku, Spu, SupplySku } from './types';

import { LIFECYCLE_META, SLA_HOURS } from './constants';

export type ControlAction = 'bulk' | 'replenish' | 'sale';

export interface MissingItem {
  domain: Domain;
  hint: string;
  key: string;
  label: string;
  required: boolean;
}

export interface CheckItem {
  key: string;
  label: string;
  ok: boolean;
}

export function nowIso() {
  return new Date().toISOString();
}

export function shiftHours(hours: number, from = Date.now()) {
  return new Date(from + hours * 3_600_000).toISOString();
}

export function fmt(iso?: string) {
  if (!iso) {
    return '—';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function pct(value: number) {
  return Math.round(value * 1000) / 10;
}

export function normalize(value: string) {
  return value.trim().toLowerCase().replaceAll(/\s+/g, '');
}

export function mapPlm(current: '' | Lifecycle, plmStatus: string) {
  if (plmStatus === '设计中' || plmStatus === '试产') {
    return {
      next: 'pending_shelf' as Lifecycle,
      reason: '设计中或试产同步为待上架',
    };
  }
  if (plmStatus === '试产上市' || plmStatus === '退市上市') {
    return {
      next: 'on_sale' as Lifecycle,
      reason: '试产上市、退市上市同步为在销售',
    };
  }
  if (plmStatus === '清仓中') {
    return { next: 'clearance' as Lifecycle, reason: '清仓中直接转换' };
  }
  if (plmStatus === '营销终止') {
    return { next: 'marketing_end' as Lifecycle, reason: '营销终止直接转换' };
  }
  if (plmStatus === '已退市') {
    if (current === 'marketing_end') {
      return {
        next: 'delisted' as Lifecycle,
        reason: '营销终止后转退市，同步为已退市',
      };
    }
    return {
      next: null,
      reason: '当前不是营销终止，已退市这一组合不更新生命周期',
    };
  }
  if (plmStatus === '已取消') {
    return { next: 'cancelled' as Lifecycle, reason: '异常终止同步为已取消' };
  }
  return { next: null, reason: '该 PLM 状态不在映射表内，不更新生命周期' };
}

export function controlOf(lifecycle: Lifecycle, action: ControlAction) {
  const label = LIFECYCLE_META[lifecycle].label;
  if (lifecycle === 'on_sale') {
    return { allow: true, reason: `${label}：允许开卖、补货和下大货单` };
  }
  if (lifecycle === 'clearance') {
    if (action === 'sale') {
      return { allow: true, reason: '清仓中允许销售' };
    }
    return { allow: false, reason: '清仓中停止补货，不可下大货单' };
  }
  if (lifecycle === 'pending_shelf') {
    if (action === 'sale') {
      return { allow: false, reason: '待上架不得开卖' };
    }
    if (action === 'bulk') {
      return { allow: false, reason: '待上架不得下大货单' };
    }
    return { allow: false, reason: '待上架不得补货' };
  }
  if (lifecycle === 'delisted') {
    return { allow: false, reason: '已退市禁止下单' };
  }
  if (lifecycle === 'marketing_end') {
    return {
      allow: false,
      reason: '营销终止(5)：停止营销投放',
    };
  }
  return { allow: false, reason: '已取消为异常终止，不开放下单与补货' };
}

export function productChecks(
  sku: ProductSku,
  spu: Spu | undefined,
  supplies: SupplySku[],
): CheckItem[] {
  const supplyOk = supplies.some(
    (item) =>
      item.governance !== 'rejected' &&
      item.supplierName &&
      item.boxSpec &&
      item.quote > 0 &&
      item.uom,
  );
  return [
    { key: 'name', label: '商品名称', ok: Boolean(sku.name) },
    { key: 'spec', label: '规格', ok: Boolean(sku.spec) },
    { key: 'gtin', label: 'GTIN', ok: Boolean(sku.gtin) },
    { key: 'hsCode', label: '关务归类', ok: Boolean(sku.hsCode) },
    { key: 'cert', label: '认证引用', ok: sku.certRefs.length > 0 },
    { key: 'brand', label: '品牌', ok: Boolean(spu?.brandCode) },
    { key: 'category', label: '类目', ok: Boolean(spu?.categoryCode) },
    { key: 'supply', label: '供应链 SKU', ok: supplyOk },
  ];
}

export function missingItems(
  sku: ProductSku,
  spu: Spu | undefined,
  supplies: SupplySku[],
): MissingItem[] {
  const items: MissingItem[] = [];
  const push = (
    key: string,
    label: string,
    domain: Domain,
    hint: string,
    required = true,
  ) => {
    items.push({ domain, hint, key, label, required });
  };
  if (!sku.name) {
    push('name', '商品名称', 'rd', '由产研或建码人补齐');
  }
  if (!sku.spec) {
    push('spec', '规格', 'rd', '补齐规格口径');
  }
  if (!spu?.brandCode) {
    push('brandCode', '品牌', 'rd', '引用基础资料品牌');
  }
  if (!spu?.categoryCode) {
    push('categoryCode', '类目', 'rd', '引用基础资料类目');
  }
  if (!sku.gtin) {
    push('gtin', 'GTIN', 'mdm', '主数据运营补齐对外主码');
  }
  if (!sku.hsCode) {
    push('hsCode', '关务归类', 'finance', '财务关务补齐 HS 编码');
  }
  if (sku.certRefs.length === 0) {
    push(
      'certRefs',
      '认证引用',
      'quality',
      '只登记 QMS 引用编号，不改认证正文',
    );
  }
  const alive = supplies.filter((item) => item.governance !== 'rejected');
  if (alive.length === 0) {
    push('supplierName', '供应商', 'supply', '供应链 SKU 必须挂产品 SKU');
    push('boxSpec', '箱规', 'supply', '按供应商独立维护，不与其他供应商共享');
    push('quote', '报价', 'purchase', '报价归采购，按供应商独立');
    push('uom', '计量单位', 'supply', '引用计量单位');
  } else {
    const supply = alive[0];
    if (!supply) {
      return items;
    }
    if (!supply.supplierName) {
      push('supplierName', '供应商', 'supply', '补齐供应商');
    }
    if (!supply.boxSpec) {
      push('boxSpec', '箱规', 'supply', '按该供应商独立箱规补齐');
    }
    if (!(supply.quote > 0)) {
      push('quote', '报价', 'purchase', '补齐该供应商报价');
    }
    if (!supply.uom) {
      push('uom', '计量单位', 'supply', '引用计量单位');
    }
  }
  return items;
}

export function slaHours(domain: Domain) {
  return SLA_HOURS[domain];
}

export function lifecycleLabel(value: Lifecycle) {
  return LIFECYCLE_META[value].label;
}
