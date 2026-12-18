import type {
  Database,
  DispatchRule,
  Domain,
  FieldDef,
  FlowTemplate,
  PlmPayload,
  ProductSku,
  QualityRule,
  SkuCategory,
  SlaRule,
  Spu,
  SupplySku,
} from './types';

import { SLA_HOURS } from './constants';
import { ensureEnums } from './enums';
import { SKU_PANES } from './sku-template';
import { ensureGovernedStatus, ensureStatusRules } from './status-flow';

const DOMAINS: Domain[] = [
  'finance',
  'mdm',
  'purchase',
  'quality',
  'rd',
  'sales',
  'supply',
];

const EN_NAME: Record<string, string> = {
  'PMAT-PCBA-01': 'Pump PCBA',
  'PMAT-SCREW-01': 'Cross screw M3',
  'PMAT-SIL-01': 'Silicone valve',
  'PSKU-BOX-01': 'Five-layer carton medium',
  'PSKU-BRA-M': 'Wireless bra M',
  'PSKU-BRA-OLD': 'Wireless bra legacy',
  'PSKU-HOME-01': 'Modal loungewear',
  'PSKU-PUMP-PK': 'Double electric breast pump pink',
  'PSKU-PUMP-WH': 'Double electric breast pump white',
  'PSKU-PUMP-WHT': 'Double electric breast pump white',
  'PSKU-WARM-01': 'Bottle warmer generation 1',
};

const LIFE_TEXT: Record<string, string> = {
  cancelled: '未上架',
  clearance: '清仓中',
  delisted: '已退市',
  marketing_end: '已退市',
  on_sale: '在销售',
  pending_shelf: '未上架',
};

function element(code: string, name: string, flex1: string): FieldDef {
  return {
    code,
    createdAt: '',
    createdBy: '商品中心',
    elementCodes: [],
    fieldType: 'text',
    flex1,
    flex2: '',
    flex3: '',
    flex4: '',
    flex5: '',
    input: 'text',
    kind: 'element',
    name,
    updatedAt: '',
    updatedBy: '商品中心',
  };
}

export function slaRuleSeed(): SlaRule[] {
  const rows: SlaRule[] = DOMAINS.map((domain) => ({
    category: domain,
    enabled: true,
    escalateHours: 24,
    hours: SLA_HOURS[domain],
    id: `SLA-${domain}`,
    scope: 'domain' as const,
    script: '',
  }));
  rows.push(
    {
      category: 'supplement',
      enabled: true,
      escalateHours: 24,
      hours: 24,
      id: 'SLA-SUPPLEMENT',
      scope: 'kind',
      script: 'kind==supplement',
    },
    {
      category: 'it',
      enabled: true,
      escalateHours: 24,
      hours: 24,
      id: 'SLA-IT',
      scope: 'kind',
      script: 'kind==it',
    },
  );
  return rows;
}

export function slaReasonSeed() {
  return [
    { enabled: true, id: 'R1', name: '上游资料未齐' },
    { enabled: true, id: 'R2', name: '跨部门等待' },
    { enabled: true, id: 'R3', name: '责任人缺勤' },
    { enabled: true, id: 'R4', name: '系统同步失败' },
  ];
}

export function tagSeed() {
  return [
    { code: 'rd', enabled: true, name: '是否产研' },
    { code: 'sale', enabled: true, name: '是否可销售' },
    { code: 'purchase', enabled: true, name: '是否可采购' },
    { code: 'forSale', enabled: true, name: '是否销售' },
    { code: 'forPurchase', enabled: true, name: '是否采购' },
    { code: 'physical', enabled: true, name: '是否实物' },
  ];
}

export function dispatchRuleSeed(): DispatchRule[] {
  return [
    { enabled: true, id: 'DSP-SALE', target: '销售', when: 'sellable' },
    { enabled: true, id: 'DSP-BUY', target: '采购', when: 'purchasable' },
    { enabled: true, id: 'DSP-WMS', target: 'WMS', when: 'physical' },
  ];
}

export function qualityRuleSeed(): QualityRule[] {
  return [
    {
      advice: '内径不能大于外径',
      enabled: true,
      id: 'QR-DIA',
      leftKey: 'innerDia',
      operator: 'gt',
      rightKey: 'outerDia',
    },
  ];
}

export function ensureSupplyElements(defs: FieldDef[] | undefined) {
  if (!Array.isArray(defs)) {
    return;
  }
  for (const row of defs) {
    if (row.code === 'supplyLead' || row.code === 'supplyMoq') {
      row.flex1 = '';
    }
  }
  const wanted = [
    element('supplyVendor', '供应商', '供货信息'),
    element('supplyUnit', '单位', '供货信息'),
  ];
  for (const row of wanted) {
    const hit = defs.find((item) => item.code === row.code);
    if (!hit) {
      defs.push(row);
      continue;
    }
    hit.flex1 = '供货信息';
    if (!hit.name) {
      hit.name = row.name;
    }
  }
}

function fillEmpty(
  profile: Record<string, string>,
  key: string,
  value: string,
) {
  const current = profile[key];
  if (typeof current === 'string' && current.trim() !== '') {
    return;
  }
  if (!value.trim()) {
    return;
  }
  profile[key] = value;
}

function eanOf(code: string) {
  let digits = '';
  for (const char of code) {
    const point = char.codePointAt(0) ?? 0;
    digits += String(point % 10);
  }
  return digits.padEnd(13, '0').slice(0, 13);
}

function categoryText(sku: ProductSku, categories: SkuCategory[]) {
  const path = Array.isArray(sku.categoryPath) ? sku.categoryPath : [];
  if (path.length === 0) {
    return sku.spuCode;
  }
  return path
    .map((code) => categories.find((item) => item.code === code)?.name ?? code)
    .join(' / ');
}

function ensureSkuBasics(db: Partial<Database>) {
  const skus = db.productSkus;
  if (!Array.isArray(skus)) {
    return;
  }
  const basic = SKU_PANES.find((item) => item.key === 'basic');
  if (!basic) {
    return;
  }
  const spus = Array.isArray(db.spus) ? db.spus : [];
  const categories = Array.isArray(db.skuCategories) ? db.skuCategories : [];
  const supplies = Array.isArray(db.supplySkus) ? db.supplySkus : [];
  for (const sku of skus) {
    if (!sku.profile) {
      sku.profile = {};
    }
    const profile = sku.profile;
    const spu = spus.find((item) => item.code === sku.spuCode);
    const supply = supplies.find((item) => item.productSkuCode === sku.code);
    const values: Record<string, string> = {
      brand: spu?.brandCode || 'BR-ROOT',
      category: categoryText(sku, categories),
      cleanMethod: '擦拭',
      cycle: '全年',
      ean13: sku.gtin || eanOf(sku.code),
      ean14: eanOf(`${sku.code}14`),
      exclusive: '否',
      exclusiveChannel: sku.channelHint || '无',
      exclusiveCountry: '无',
      goodsType: sku.track === 'rd' ? '产研' : '非产研',
      image: 'PLM',
      inboxItems: sku.name,
      modelCode: sku.plmCode || sku.code,
      modelName: sku.spec || sku.name,
      onlineName: sku.name,
      onlineSpec: sku.spec || sku.name,
      planner: '林晓',
      productManager: '吴迪',
      remark: '无',
      retailCurrency: 'USD',
      retailPrice: '99',
      salesAttr: sku.spec || '标准',
      salesRegion: 'CN',
      sellingPoint: sku.spec || sku.name,
      skuCode: sku.code,
      skuNameCn: sku.name,
      skuNameEn: EN_NAME[sku.code] || sku.code.replaceAll('-', ' '),
      skuStatus: LIFE_TEXT[sku.lifecycle] || '未上架',
      spuCode: sku.spuCode,
      supplyCode: supply?.code || '无',
      vocModel: sku.spec || sku.name,
    };
    for (const field of basic.fields) {
      fillEmpty(profile, field.key, values[field.key] ?? '');
    }
  }
}

function ensureDiameter(skus: ProductSku[] | undefined) {
  if (!Array.isArray(skus) || skus.length === 0) {
    return;
  }
  const host = skus.find((item) => item.code === 'PSKU-BOX-01') ?? skus[0];
  if (!host) {
    return;
  }
  if (!host.profile) {
    host.profile = {};
  }
  const inner = host.profile.innerDia ?? '';
  const outer = host.profile.outerDia ?? '';
  if (inner.trim() === '' && outer.trim() === '') {
    host.profile.innerDia = '40';
    host.profile.outerDia = '30';
  }
}

function ensureFlows(flows: FlowTemplate[] | undefined) {
  if (!Array.isArray(flows)) {
    return;
  }
  const preset: Record<
    string,
    { bindKey: string; bindKind: 'pane' | 'template' }
  > = {
    DERIVE: { bindKey: 'basic', bindKind: 'pane' },
    MASTER_CHANGE: { bindKey: 'TPL-MAT', bindKind: 'template' },
    NON_RD_CREATE: { bindKey: 'TPL-NRD', bindKind: 'template' },
    NON_RD_LIFECYCLE: { bindKey: 'warranty', bindKind: 'pane' },
    RD_INTAKE: { bindKey: 'TPL-RD', bindKind: 'template' },
    SUPPLY_CREATE: { bindKey: 'pack', bindKind: 'pane' },
  };
  for (const flow of flows) {
    if (typeof flow.script !== 'string') {
      flow.script = '';
    }
    const bind = preset[flow.code];
    if (bind && !flow.bindKey) {
      flow.bindKey = bind.bindKey;
      flow.bindKind = bind.bindKind;
    }
  }
}

function srmPayload(): PlmPayload {
  return {
    boxSpec: '',
    brandCode: '',
    categoryCode: '',
    certs: [],
    failReason: '来源字段与主档不一致，未写入',
    gtin: '',
    objectKind: 'material',
    retryCount: 0,
    hsCode: '',
    id: 'SRM-IN-001',
    name: '吸塑包装盒',
    plmCode: 'SRM-PKG-02',
    plmStatus: '试产',
    quote: 0,
    receivedAt: '',
    sourceSystem: 'SRM',
    spec: '透明 / 单只',
    status: 'rejected',
    supplierCode: 'SUP-DG',
    supplierName: '苏州包材',
    uom: 'PCS',
  };
}

export function matchScript(script: string, record: Record<string, string>) {
  const text = script.trim();
  if (!text) {
    return true;
  }
  const parts = text
    .split('&&')
    .map((item) => item.trim())
    .filter((item) => item !== '');
  for (const part of parts) {
    const matched = part.match(/^(\w+)\s*(==|!=|>=|<=|>|<)\s*(.+)$/);
    if (!matched) {
      return false;
    }
    const key = matched[1] ?? '';
    const op = matched[2] ?? '';
    const raw = (matched[3] ?? '').trim().replaceAll(/^['"]|['"]$/g, '');
    const left = record[key] ?? '';
    const leftNum = Number(left);
    const rightNum = Number(raw);
    const bothNum =
      left !== '' &&
      raw !== '' &&
      !Number.isNaN(leftNum) &&
      !Number.isNaN(rightNum);
    if (op === '==') {
      if (left !== raw) {
        return false;
      }
    } else if (op === '!=') {
      if (left === raw) {
        return false;
      }
    } else if (!bothNum) {
      return false;
    } else if (op === '>' && !(leftNum > rightNum)) {
      return false;
    } else if (op === '>=' && !(leftNum >= rightNum)) {
      return false;
    } else if (op === '<' && !(leftNum < rightNum)) {
      return false;
    } else if (op === '<=' && !(leftNum <= rightNum)) {
      return false;
    }
  }
  return true;
}

export function matchSlaRule(
  rules: SlaRule[] | undefined,
  order: {
    domain: string;
    escalateLevel: number;
    kind: string;
    status: string;
  },
) {
  const list = Array.isArray(rules) ? rules : [];
  const matched = list.filter((rule) => {
    if (!rule.enabled) {
      return false;
    }
    const categoryOk =
      rule.scope === 'domain'
        ? rule.category === order.domain
        : rule.category === order.kind;
    if (!categoryOk) {
      return false;
    }
    return matchScript(rule.script, {
      domain: order.domain,
      escalateLevel: String(order.escalateLevel),
      kind: order.kind,
      status: order.status,
    });
  });
  const byKind = matched.find((rule) => rule.scope === 'kind');
  if (byKind) {
    return byKind;
  }
  return matched.find((rule) => rule.scope === 'domain');
}

export function violates(
  left: number,
  operator: QualityRule['operator'],
  right: number,
) {
  if (operator === 'gt') {
    return left > right;
  }
  if (operator === 'gte') {
    return left >= right;
  }
  if (operator === 'lt') {
    return left < right;
  }
  if (operator === 'lte') {
    return left <= right;
  }
  if (operator === 'eq') {
    return left === right;
  }
  return left !== right;
}

export function similarName(left: string, right: string) {
  const a = left.trim().toLowerCase();
  const b = right.trim().toLowerCase();
  if (a.length < 2 || b.length < 2 || a === b) {
    return a.length >= 2 && a === b;
  }
  if (a.includes(b) || b.includes(a)) {
    return true;
  }
  let same = 0;
  const limit = Math.min(a.length, b.length);
  for (let index = 0; index < limit; index += 1) {
    if (a[index] !== b[index]) {
      break;
    }
    same += 1;
  }
  return same >= 4;
}

export function ensurePhase(db: Partial<Database>) {
  ensureSupplyElements(db.fieldDefs);
  ensureSkuBasics(db);
  ensureDiameter(db.productSkus);
  if (!Array.isArray(db.slaRules)) {
    db.slaRules = slaRuleSeed();
  } else if (!db.slaRules.some((item) => item.id === 'SLA-IT')) {
    db.slaRules.push({
      category: 'it',
      enabled: true,
      escalateHours: 24,
      hours: 24,
      id: 'SLA-IT',
      scope: 'kind',
      script: 'kind==it',
    });
  }
  if (!Array.isArray(db.slaReasons)) {
    db.slaReasons = slaReasonSeed();
  }
  if (!Array.isArray(db.tagDefs)) {
    db.tagDefs = tagSeed();
  }
  for (const tag of db.tagDefs) {
    if (!Array.isArray(tag.projectCodes)) {
      tag.projectCodes = [];
    }
  }
  for (const item of tagSeed()) {
    if (!db.tagDefs.some((tag) => tag.code === item.code)) {
      db.tagDefs.push({ ...item, projectCodes: [] });
    }
  }
  if (Array.isArray(db.dispatchRules)) {
    for (const rule of dispatchRuleSeed()) {
      if (!db.dispatchRules.some((item) => item.id === rule.id)) {
        db.dispatchRules.push(rule);
      }
    }
  } else {
    db.dispatchRules = dispatchRuleSeed();
  }
  if (!Array.isArray(db.tagBinds)) {
    db.tagBinds = [];
  }
  if (!Array.isArray(db.qualityRules)) {
    db.qualityRules = qualityRuleSeed();
  }
  ensureFlows(db.flows);
  if (Array.isArray(db.changeOrders)) {
    for (const order of db.changeOrders) {
      if (!Array.isArray(order.ccActorIds)) {
        order.ccActorIds = [];
      }
    }
  }
  if (Array.isArray(db.workOrders)) {
    for (const order of db.workOrders) {
      if (typeof order.overdueReason !== 'string') {
        order.overdueReason = '';
      }
      if (typeof order.sourceKey !== 'string') {
        order.sourceKey = '';
      }
      if (!Array.isArray(order.logs)) {
        order.logs = [];
      }
      for (let index = order.logs.length - 1; index >= 0; index -= 1) {
        const line = order.logs[index];
        const text = `${line?.action ?? ''}${line?.remark ?? ''}`;
        if (text.includes('按页签拆') || text.includes('不建补')) {
          order.logs.splice(index, 1);
        }
      }
    }
  }
  if (!Array.isArray(db.payloads)) {
    db.payloads = [];
  }
  for (const row of db.payloads) {
    if (row.sourceSystem !== 'PLM' && row.sourceSystem !== 'SRM') {
      row.sourceSystem = 'PLM';
    }
    if (typeof row.failReason !== 'string') {
      row.failReason = row.status === 'rejected' ? '未写入' : '';
    }
    if (row.objectKind !== 'material' && row.objectKind !== 'product') {
      row.objectKind = row.sourceSystem === 'SRM' ? 'material' : 'product';
    }
    if (typeof row.retryCount !== 'number') {
      row.retryCount = 0;
    }
  }
  if (!db.payloads.some((item) => item.sourceSystem === 'SRM')) {
    db.payloads.push(srmPayload());
  }
  if (!db.payloads.some((item) => item.id === 'PLM-IN-FAIL')) {
    db.payloads.push({
      boxSpec: '',
      brandCode: 'BR-ROOT',
      categoryCode: 'CAT-WARM',
      certs: [],
      failReason: '来源字段与主档不一致，未写入',
      gtin: '',
      hsCode: '',
      id: 'PLM-IN-FAIL',
      name: '恒温温奶器 同步失败',
      objectKind: 'product',
      plmCode: 'PSKU-WARM-FAIL',
      plmStatus: '试产',
      quote: 0,
      receivedAt: '',
      retryCount: 0,
      sourceSystem: 'PLM',
      spec: '',
      status: 'rejected',
      supplierCode: '',
      supplierName: '',
      uom: 'PCS',
    });
  }
  ensureEnums(db);
  ensureStatusRules(db);
  ensureGovernedStatus(db);
}

export function supplyFieldValue(row: SupplySku, code: string) {
  if (code === 'supplyVendor') {
    return row.supplierName;
  }
  if (code === 'supplyUnit') {
    return row.uom;
  }
  const extras = row.extras;
  if (!extras) {
    return '';
  }
  return extras[code] ?? '';
}

export function spuOf(spus: Spu[] | undefined, code: string) {
  if (!Array.isArray(spus)) {
    return undefined;
  }
  return spus.find((item) => item.code === code);
}
