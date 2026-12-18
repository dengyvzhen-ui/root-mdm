import type { Database, EnumGroup, EnumItem } from './types';

import { DOMAIN_LABEL } from './constants';
import { SKU_PANES } from './sku-template';

function items(pairs: Array<[string, string]>): EnumItem[] {
  return pairs.map(([value, label]) => ({
    enabled: true,
    label,
    value,
  }));
}

function group(
  code: string,
  name: string,
  pairs: Array<[string, string]>,
): EnumGroup {
  return {
    builtin: true,
    code,
    items: items(pairs),
    name,
  };
}

function skuGroups(): EnumGroup[] {
  const groups: EnumGroup[] = [];
  const seen = new Set<string>();
  for (const pane of SKU_PANES) {
    for (const field of pane.fields) {
      if (field.kind !== 'select' || field.key === 'brand') {
        continue;
      }
      if (!field.options || field.options.length === 0 || seen.has(field.key)) {
        continue;
      }
      seen.add(field.key);
      groups.push(
        group(
          field.key,
          field.label,
          field.options.map((value) => [value, value]),
        ),
      );
    }
  }
  return groups;
}

function extraGroups(): EnumGroup[] {
  const domainPairs = Object.entries(DOMAIN_LABEL).map(
    ([value, label]) => [value, label] as [string, string],
  );
  return [
    group('ticketStatus', '工单状态', [
      ['open', '待补录'],
      ['escalated', '已升级'],
      ['rejected', '已驳回'],
      ['review_domain', '领域审核'],
      ['review_mdm', '主数据复核'],
      ['done', '已完成'],
    ]),
    group('domain', '责任域', domainPairs),
    group('aliasType', '别名类型', [
      ['channel', '渠道码'],
      ['history', '历史码'],
      ['platform', '平台码'],
      ['plm', 'PLM 码'],
    ]),
    group('relationKind', '关系类型', [
      ['package', '包装'],
      ['substitute', '替代'],
      ['combo', '组合'],
    ]),
    group('tagScope', '标签范围', [
      ['product', '商品'],
      ['material', '物料'],
    ]),
    group('tagKind', '标签对象', [
      ['category', '类目'],
      ['type', '类型'],
    ]),
    group('fieldType', '字段类型', [
      ['text', '文本'],
      ['number', '数字'],
      ['date', '日期'],
      ['enum', '枚举'],
      ['bool', '是否'],
    ]),
    group('fieldKind', '字段分类', [
      ['element', '字段要素'],
      ['project', '字段项目'],
    ]),
    group('compareOp', '比较符', [
      ['gt', '>'],
      ['gte', '>='],
      ['lt', '<'],
      ['lte', '<='],
      ['eq', '='],
      ['neq', '≠'],
    ]),
    group('slaScope', 'SLA 分类', [
      ['domain', '责任域'],
      ['kind', '工单类型'],
    ]),
    group('ticketKind', '工单类型', [
      ['supplement', '补录'],
      ['missing_field', '缺字段'],
      ['diff_receipt', '分发失败'],
      ['it', 'IT工单'],
    ]),
    group('flowBind', '审批绑定', [
      ['template', '编码模板'],
      ['pane', '信息页签'],
    ]),
    group('assignMode', '审批指派', [
      ['role', '角色'],
      ['person', '人员'],
    ]),
    group('approvalMode', '审批方式', [
      ['approve', '审批'],
      ['countersign', '会签'],
    ]),
    group('recordStatus', '资料状态', [
      ['active', '已生效'],
      ['disabled', '未生效'],
    ]),
    group('classSource', '类目来源', [
      ['rd', '产研类'],
      ['non_rd', '非产研类'],
    ]),
    group('codeSource', '编码来源', [
      ['rd', '产研同步'],
      ['non_rd', '非产研'],
    ]),
    group('typeLevel', '类型等级', [
      ['1', '一级类型'],
      ['2', '二级类型'],
      ['3', '三级类型'],
    ]),
    group('nodeSource', '资料来源', [
      ['manual', '自行维护'],
      ['sync', '系统同步'],
    ]),
    group('publishInterval', '发布间隔', [
      ['30', '每 30 分钟'],
      ['60', '每 60 分钟'],
      ['120', '每 2 小时'],
      ['1440', '每天'],
    ]),
    group('plmStatus', 'PLM 状态', [
      ['设计中', '设计中'],
      ['试产', '试产'],
      ['试产上市', '试产上市'],
      ['退市上市', '退市上市'],
      ['清仓中', '清仓中'],
      ['营销终止', '营销终止'],
      ['已退市', '已退市'],
      ['已取消', '已取消'],
    ]),
    group('mskuBiz', '营销业务状态', [
      ['未上架', '未上架'],
      ['在售', '在售'],
      ['清仓', '清仓'],
      ['停补', '停补'],
    ]),
  ];
}

export function enumSeed(): EnumGroup[] {
  const groups = skuGroups();
  const codes = new Set(groups.map((item) => item.code));
  for (const extra of extraGroups()) {
    if (!codes.has(extra.code)) {
      groups.push(extra);
    }
  }
  return groups;
}

function appendCenterNames(db: Partial<Database>) {
  const status = db.enums?.find((item) => item.code === 'skuStatus');
  const centers = Array.isArray(db.centerLifecycles) ? db.centerLifecycles : [];
  if (!status) {
    return;
  }
  if (!Array.isArray(status.items)) {
    status.items = [];
  }
  for (const center of centers) {
    if (status.items.some((item) => item.value === center.name)) {
      continue;
    }
    status.items.push({
      enabled: true,
      label: center.name,
      value: center.name,
    });
  }
}

export function ensureEnums(db: Partial<Database>) {
  const seeded = enumSeed();
  if (!Array.isArray(db.enums)) {
    db.enums = seeded;
    appendCenterNames(db);
    return;
  }
  for (const seed of seeded) {
    if (db.enums.some((item) => item.code === seed.code)) {
      continue;
    }
    db.enums.push(seed);
    if (seed.code === 'skuStatus') {
      appendCenterNames(db);
    }
  }
  const ticket = db.enums.find((item) => item.code === 'ticketKind');
  if (ticket && !ticket.items.some((item) => item.value === 'it')) {
    ticket.items.push({ enabled: true, label: 'IT工单', value: 'it' });
  }
}

export function enumOptionsOf(groups: EnumGroup[] | undefined, code: string) {
  const found = (Array.isArray(groups) ? groups : []).find(
    (item) => item.code === code,
  );
  if (!found || !Array.isArray(found.items)) {
    return [];
  }
  return found.items
    .filter((item) => item.enabled)
    .map((item) => ({ label: item.label, value: item.value }));
}

export function enumLabelOf(
  groups: EnumGroup[] | undefined,
  code: string,
  value: string,
  fallback: string,
) {
  const list = Array.isArray(groups) ? groups : [];
  const found = list.find((item) => item.code === code);
  const row = found?.items?.find((item) => item.value === value);
  if (row) {
    return row.label;
  }
  return fallback;
}
