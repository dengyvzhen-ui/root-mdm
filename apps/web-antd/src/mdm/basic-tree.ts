import type {
  BasicNode,
  BasicScope,
  Database,
  FieldDef,
  FieldValueType,
  MaterialItem,
  ProductClass,
  SkuCategory,
} from './types';

import { ensureSupplyElements } from './phase';

const FLEX_KEYS = ['flex1', 'flex2', 'flex3', 'flex4', 'flex5'] as const;

function fieldTypeOf(input: FieldDef['input'] | undefined): FieldValueType {
  return input === 'select' ? 'enum' : 'text';
}

export function ensureFieldMeta(defs: FieldDef[] | undefined) {
  if (!Array.isArray(defs)) {
    return;
  }
  for (const row of defs) {
    if (!row.fieldType) {
      row.fieldType = fieldTypeOf(row.input);
    }
    if (!row.createdBy) {
      row.createdBy = 'PLM';
    }
    if (!row.updatedBy) {
      row.updatedBy = row.createdBy;
    }
    if (!row.updatedAt) {
      row.updatedAt = row.createdAt || '';
    }
    for (const key of FLEX_KEYS) {
      if (typeof row[key] !== 'string') {
        row[key] = '';
      }
    }
  }
  ensureSupplyElements(defs);
}

function mapClass(item: ProductClass, scope: BasicScope): BasicNode {
  const prefix = scope === 'product' ? '' : 'SRM-';
  return {
    code: `${prefix}${item.code}`,
    createdAt: item.createdAt,
    kind: 'category',
    level: item.level,
    name: item.name,
    parentCode: item.parentCode ? `${prefix}${item.parentCode}` : '',
    scope,
    source: 'manual',
    status: item.status,
    tag: item.tag,
  };
}

function mapType(
  item: SkuCategory,
  parentCode: string,
  scope: BasicScope,
): BasicNode {
  const prefix = scope === 'product' ? 'TYP-' : 'SRM-TYP-';
  return {
    code: `${prefix}${item.code}`,
    createdAt: item.createdAt,
    kind: 'type',
    level: item.level,
    name: item.name,
    parentCode: parentCode ? `${prefix}${parentCode}` : '',
    scope,
    source: item.level >= 3 ? 'sync' : 'manual',
    status: 'active',
    tag: '',
  };
}

function markCategoryLeaves(nodes: BasicNode[]) {
  const parents = new Set(
    nodes
      .filter((item) => item.kind === 'category' && item.parentCode)
      .map((item) => item.parentCode),
  );
  for (const item of nodes) {
    if (item.kind === 'category' && !parents.has(item.code)) {
      item.source = 'sync';
    }
  }
}

export function basicNodeSeed(
  classes: ProductClass[],
  types: SkuCategory[],
): BasicNode[] {
  const parentOf = new Map<string, string>();
  const ordered = [...types].toSorted((a, b) => a.level - b.level);
  for (const item of ordered) {
    for (const child of item.childCodes) {
      if (!parentOf.has(child)) {
        parentOf.set(child, item.code);
      }
    }
  }
  const nodes: BasicNode[] = [];
  for (const scope of ['product', 'material'] as const) {
    nodes.push(
      ...classes.map((item) => mapClass(item, scope)),
      ...ordered.map((item) =>
        mapType(item, parentOf.get(item.code) ?? '', scope),
      ),
    );
  }
  markCategoryLeaves(nodes);
  return nodes;
}

export function materialSeed(syncedAt = ''): MaterialItem[] {
  return [
    {
      categoryCode: 'SRM-PC-PART',
      code: 'SRM-SCR-01',
      name: '十字螺丝 M3',
      spec: '镀镍 / 袋装',
      status: 'active',
      supplierName: '东莞精工',
      syncedAt,
      typeCode: 'SRM-TYP-MAT',
    },
    {
      categoryCode: 'SRM-PC-PET',
      code: 'SRM-PKG-02',
      name: '吸塑包装盒',
      spec: '透明 / 单只',
      status: 'active',
      supplierName: '苏州包材',
      syncedAt,
      typeCode: 'SRM-TYP-PART',
    },
    {
      categoryCode: 'SRM-PC-TOY',
      code: 'SRM-FAB-03',
      name: '莫代尔面料',
      spec: '160g / 米',
      status: 'active',
      supplierName: '南通纺织',
      syncedAt,
      typeCode: 'SRM-TYP-MAT',
    },
  ];
}

export function ensureMasterData(db: Partial<Database>) {
  ensureFieldMeta(db.fieldDefs);
  if (!Array.isArray(db.basicNodes) || db.basicNodes.length === 0) {
    db.basicNodes = basicNodeSeed(
      db.productClasses ?? [],
      db.skuCategories ?? [],
    );
  }
  if (!Array.isArray(db.materials) || db.materials.length === 0) {
    db.materials = materialSeed();
  }
  if (!Array.isArray(db.hiddenMenus)) {
    db.hiddenMenus = [];
  }
  if (!db.publishPolicy) {
    db.publishPolicy = {
      intervalMinutes: 60,
      lastRunAt: '',
      manual: true,
      scheduled: false,
    };
    db.hiddenMenus = db.hiddenMenus.filter(
      (item) => item !== '/mdm/product/wizard',
    );
  }
  if (!db.publishPolicy.intervalMinutes) {
    db.publishPolicy.intervalMinutes = 60;
  }
  if (Array.isArray(db.supplySkus)) {
    for (const row of db.supplySkus) {
      if (!row.extras) {
        row.extras = {};
      }
    }
  }
}
