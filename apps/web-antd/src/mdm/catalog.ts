import type {
  CodeRule,
  FieldDef,
  FieldSnapshotItem,
  FieldTemplate,
  FieldValueType,
  ProductClass,
  SkuCategory,
  TemplatePick,
} from './types';

import { SKU_PANES } from './sku-template';

function fieldMeta(
  input: 'select' | 'text',
): Pick<
  FieldDef,
  | 'createdBy'
  | 'fieldType'
  | 'flex1'
  | 'flex2'
  | 'flex3'
  | 'flex4'
  | 'flex5'
  | 'updatedAt'
  | 'updatedBy'
> {
  const fieldType: FieldValueType = input === 'select' ? 'enum' : 'text';
  return {
    createdBy: 'PLM',
    fieldType,
    flex1: '',
    flex2: '',
    flex3: '',
    flex4: '',
    flex5: '',
    updatedAt: '',
    updatedBy: 'PLM',
  };
}

function clonePick(pick: TemplatePick): TemplatePick {
  return {
    elementCodes: [...pick.elementCodes],
    projectCode: pick.projectCode,
  };
}

export function buildFieldDefs(): FieldDef[] {
  const used = new Set<string>();
  const defs: FieldDef[] = [];
  for (const pane of SKU_PANES) {
    const elementCodes: string[] = [];
    for (const field of pane.fields) {
      let name = field.label;
      if (used.has(name)) {
        name = `${pane.label}${field.label}`;
      }
      used.add(name);
      const code = field.key === pane.key ? `${field.key}Item` : field.key;
      elementCodes.push(code);
      defs.push({
        auto: field.auto,
        code,
        createdAt: '',
        elementCodes: [],
        input: field.kind,
        kind: 'element',
        name,
        options: field.options ? [...field.options] : undefined,
        plm: field.plm,
        required: field.required,
        unit: field.unit,
        ...fieldMeta(field.kind),
      });
    }
    let projectName = pane.label;
    if (used.has(projectName)) {
      projectName = `${pane.label}项目`;
    }
    used.add(projectName);
    defs.push({
      code: pane.key,
      createdAt: '',
      elementCodes,
      input: 'text',
      kind: 'project',
      name: projectName,
      table: pane.table,
      ...fieldMeta('text'),
    });
  }
  defs.push(
    {
      ...fieldMeta('text'),
      code: 'supplyVendor',
      createdAt: '',
      elementCodes: [],
      flex1: '供货信息',
      input: 'text',
      kind: 'element',
      name: '供应商',
    },
    {
      ...fieldMeta('text'),
      code: 'supplyUnit',
      createdAt: '',
      elementCodes: [],
      flex1: '供货信息',
      input: 'text',
      kind: 'element',
      name: '单位',
    },
  );
  return defs;
}

export function picksOf(
  projectCodes: string[],
  defs: FieldDef[],
): TemplatePick[] {
  return projectCodes.map((code) => ({
    elementCodes: [
      ...(defs.find((item) => item.code === code && item.kind === 'project')
        ?.elementCodes ?? []),
    ],
    projectCode: code,
  }));
}

export function snapshotOf(
  picks: TemplatePick[],
  defs: FieldDef[],
): FieldSnapshotItem[] {
  const items: FieldSnapshotItem[] = [];
  for (const pick of picks) {
    const project = defs.find(
      (item) => item.code === pick.projectCode && item.kind === 'project',
    );
    if (!project) {
      continue;
    }
    if (project.table) {
      items.push({
        key: project.code,
        kind: 'text',
        label: project.name,
        projectKey: project.code,
        projectLabel: project.name,
        table: project.table,
      });
    }
    for (const code of pick.elementCodes) {
      const element = defs.find(
        (item) => item.code === code && item.kind === 'element',
      );
      if (!element) {
        continue;
      }
      items.push({
        auto: element.auto,
        key: element.code,
        kind: element.input,
        label: element.name,
        options: element.options ? [...element.options] : undefined,
        plm: element.plm,
        projectKey: project.code,
        projectLabel: project.name,
        required: element.required,
        unit: element.unit,
      });
    }
  }
  return items;
}

export function productClassSeed(): ProductClass[] {
  const row = (
    code: string,
    name: string,
    level: 1 | 2 | 3,
    parentCode = '',
  ): ProductClass => ({
    code,
    createdAt: '',
    level,
    name,
    parentCode,
    source: 'rd',
    status: 'active',
    tag: '',
  });
  return [
    row('PC-PART', '配件', 1),
    row('PC-GROW', '成长耐用', 1),
    row('PC-BABY', '母婴电器', 1),
    row('PC-PUMP', '吸奶器', 2, 'PC-BABY'),
    row('PC-PUMP-D', '双边电动吸奶器', 3, 'PC-PUMP'),
    row('PC-WARM', '温奶器', 2, 'PC-BABY'),
    row('PC-COMBO', '组合商品', 1),
    row('PC-SPORT', '运动康复', 1),
    row('PC-FMCG', '快消', 1),
    row('PC-FEED', '喂哺用具', 1),
    row('PC-CARE', '个护营养', 1),
    row('PC-CLOTH', '服饰', 1),
    row('PC-BRA', '文胸', 2, 'PC-CLOTH'),
    row('PC-HOME', '家居服', 2, 'PC-CLOTH'),
    row('PC-PET', '宠物用品', 1),
    row('PC-TOY', '玩具', 1),
  ];
}

export function categorySeed(): SkuCategory[] {
  return [
    {
      childCodes: ['SALE', 'NSALE'],
      code: 'RD',
      createdAt: '',
      level: 1,
      name: '产研',
    },
    {
      childCodes: ['SALE', 'NSALE'],
      code: 'NRD',
      createdAt: '',
      level: 1,
      name: '非产研',
    },
    {
      childCodes: ['VIRT', 'PART', 'MAT'],
      code: 'SALE',
      createdAt: '',
      level: 2,
      name: '可销售',
    },
    {
      childCodes: ['VIRT', 'PART', 'MAT'],
      code: 'NSALE',
      createdAt: '',
      level: 2,
      name: '不可销售',
    },
    {
      childCodes: [],
      code: 'VIRT',
      createdAt: '',
      level: 3,
      name: '虚拟产品',
    },
    {
      childCodes: [],
      code: 'PART',
      createdAt: '',
      level: 3,
      name: '配件',
    },
    {
      childCodes: [],
      code: 'MAT',
      createdAt: '',
      level: 3,
      name: '物料',
    },
  ];
}

export function templateSeed(): FieldTemplate[] {
  const defs = buildFieldDefs();
  const commonV1 = picksOf(['basic', 'pack'], defs);
  const commonV2 = picksOf(
    ['basic', 'pack', 'warranty', 'customs', 'clearance'],
    defs,
  );
  const material = picksOf(
    ['basic', 'pack', 'customs', 'clearance', 'shipping'],
    defs,
  );
  return [
    {
      code: 'TPL-NRD',
      createdAt: '',
      currentVersion: 2,
      draft: commonV2.map((item) => clonePick(item)),
      name: '非产研通用',
      versions: [
        {
          createdAt: '',
          note: '',
          picks: commonV1,
          snapshot: snapshotOf(commonV1, defs),
          version: 1,
        },
        {
          createdAt: '',
          note: '',
          picks: commonV2.map((item) => clonePick(item)),
          snapshot: snapshotOf(commonV2, defs),
          version: 2,
        },
      ],
    },
    {
      code: 'TPL-RD',
      createdAt: '',
      currentVersion: 1,
      draft: commonV2.map((item) => clonePick(item)),
      name: '产研通用',
      versions: [
        {
          createdAt: '',
          note: '复制自非产研通用',
          picks: commonV2.map((item) => clonePick(item)),
          snapshot: snapshotOf(commonV2, defs),
          version: 1,
        },
      ],
    },
    {
      code: 'TPL-MAT',
      createdAt: '',
      currentVersion: 1,
      draft: material.map((item) => clonePick(item)),
      name: '非产研物料',
      versions: [
        {
          createdAt: '',
          note: '',
          picks: material.map((item) => clonePick(item)),
          snapshot: snapshotOf(material, defs),
          version: 1,
        },
      ],
    },
  ];
}

export function codeRuleSeed(): CodeRule[] {
  return [
    {
      code: 'RD-FG',
      example: 'PSKU-PUMP-WH',
      name: '产研成品',
      pattern: 'PSKU-{PLM}',
      remark: 'PLM 下发后沿用原编码',
      source: 'rd',
    },
    {
      code: 'RD-MAT',
      example: 'PMAT-SCREW-01',
      name: '产研物料',
      pattern: 'PMAT-{PLM}',
      remark: '产研物料编码',
      source: 'rd',
    },
    {
      code: 'NRD-ITEM',
      example: 'NRD-MAT-001',
      name: '非产研物料',
      pattern: 'NRD-{L3}-{SEQ}',
      remark: '三级类型 + 流水',
      source: 'non_rd',
    },
    {
      code: 'NRD-PART',
      example: 'NRD-PART-001',
      name: '非产研配件',
      pattern: 'NRD-PART-{SEQ}',
      remark: '配件固定前缀',
      source: 'non_rd',
    },
  ];
}
