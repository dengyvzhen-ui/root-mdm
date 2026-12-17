export interface SkuField {
  auto?: boolean;
  key: string;
  kind: 'select' | 'text';
  label: string;
  options?: string[];
  plm?: boolean;
  required?: boolean;
  unit?: string;
}

export interface SkuPane {
  fields: SkuField[];
  key: string;
  label: string;
  table?: 'clearance' | 'combo';
}

const yesNo = ['是', '否'];
const skuStatus = ['未上架', '在销售', '清仓中', '已退市'];
const logistics = ['普货', '带电', '含磁', '液体', '粉末', '膏体'];

function text(
  key: string,
  label: string,
  extra: Partial<SkuField> = {},
): SkuField {
  return { key, kind: 'text', label, ...extra };
}

function select(
  key: string,
  label: string,
  options: string[],
  extra: Partial<SkuField> = {},
): SkuField {
  return { key, kind: 'select', label, options, ...extra };
}

export const SKU_PANES: SkuPane[] = [
  {
    key: 'basic',
    label: '基本属性',
    fields: [
      text('skuCode', 'SKU编码', { auto: true }),
      text('skuNameCn', 'SKU中文名称', { required: true }),
      text('skuNameEn', 'SKU英文名称', { required: true }),
      select('skuStatus', 'SKU状态', skuStatus),
      text('spuCode', '商品SPU编码'),
      text('category', '分类'),
      text('modelCode', '产品型号编码'),
      text('modelName', '产品型号名称', { required: true }),
      select('brand', '品牌', [], { required: true }),
      text('vocModel', 'VOC型号', { required: true }),
      text('retailPrice', 'SKU建议零售价', { required: true, unit: 'USD' }),
      text('retailCurrency', '建议零售价币种'),
      select('exclusive', '是否专供', yesNo),
      text('exclusiveCountry', '专供国家'),
      text('exclusiveChannel', '专供渠道'),
      text('salesRegion', '销售国家/区域'),
      text('productManager', '所属产品经理'),
      text('planner', '所属计划专员'),
      text('salesAttr', 'SKU销售属性'),
      text('cycle', '适用周期'),
      text('cleanMethod', '清洁方式说明'),
      text('inboxItems', '彩盒内的所有产品及配件', { required: true }),
      text('sellingPoint', '卖点', { required: true }),
      text('ean13', 'EAN13码'),
      text('ean14', 'EAN14码'),
      text('onlineName', '线上产品全称'),
      text('onlineSpec', '在线完整产品规格'),
      text('image', 'SKU图片'),
      text('supplyCode', '供应链SKU编码'),
      text('goodsType', '商品类型'),
      text('remark', '备注'),
    ],
  },
  {
    key: 'pack',
    label: '产品包装信息',
    fields: [
      text('cartonLength', '外箱长度', { plm: true, required: true }),
      text('cartonWidth', '外箱宽度', { plm: true, required: true }),
      text('cartonHeight', '外箱高度', { plm: true, required: true }),
      text('cartonSize', '外箱尺寸(长宽高)', { plm: true, required: true }),
      text('cartonGross', '外箱毛重', { plm: true, required: true }),
      text('cartonNet', '外箱净重', { plm: true, required: true }),
      text('cartonQty', '单箱数量', { plm: true, required: true }),
      text('packMaterial', '包装材质'),
      text('netLength', '产品净长度'),
      text('netWidth', '产品净宽度'),
      text('netHeight', '产品净高度'),
      text('netSize', '产品净尺寸(长宽高)'),
      text('packLength', '产品包装长度'),
      text('packWidth', '产品包装宽度'),
      text('packHeight', '产品包装高度'),
      text('packSize', '产品包装尺寸(长宽高)'),
      text('grossWeight', '产品毛重', { required: true }),
      text('netWeight', '产品净重', { required: true }),
      select('logistics', '物流属性', logistics, { required: true }),
    ],
  },
  {
    key: 'battery',
    label: '产品电池信息',
    fields: [
      select('hasBattery', '产品是否含有电池', yesNo, { required: true }),
      select('batteryBuiltIn', '电池是否内置', yesNo, { required: true }),
      text('batteryType', '电池类型'),
      text('batteryUn', '电池UN编码'),
      text('batteryCell', '电池芯/电池组'),
      text('batteryPack', '电池组包装'),
      text('batteryWeight', '电池组重量(g)'),
      text('cellSeries', '电芯串并联方式'),
      text('voltage', '电压(V)'),
      text('capacity', '电池容量(mAh)'),
      text('energy', '电池能量(Wh)'),
      text('packSeries', '电池组串并联方式'),
      text('packCount', '电池组数量'),
    ],
  },
  {
    key: 'charger',
    label: '充电座电池信息',
    fields: [
      select('dockHasBattery', '是否含有电池', yesNo),
      select('dockBuiltIn', '电池是否内置', yesNo),
      text('dockBatteryType', '电池类型'),
      text('dockBatteryUn', '电池UN编码'),
      text('dockBatteryCell', '电池芯/电池组'),
      text('dockBatteryPack', '电池组包装'),
      text('dockBatteryWeight', '电池组重量(g)'),
      text('dockCellSeries', '电芯串并联方式'),
      text('dockVoltage', '电压(V)'),
      text('dockCapacity', '电池容量(mAh)'),
      text('dockEnergy', '电池能量(Wh)'),
      text('dockPackSeries', '电池组串并联方式'),
      text('dockPackCount', '电池组数量'),
    ],
  },
  {
    key: 'cert',
    label: '认证信息',
    fields: [
      text('certNameEn', '认证产品名称（英文）'),
      text('certType', '认证类型'),
      text('certAddress', '认证地址'),
      text('certCountry', '认证适用国家名称'),
      text('certStart', '产品认证生效日期'),
      text('certEnd', '产品认证失效日期'),
      text('certStatus', '认证状态'),
    ],
  },
  {
    key: 'warranty',
    label: '质保信息',
    fields: [
      select('warranty', '是否保修', yesNo),
      text('warrantyTerm', '保修时效'),
      text('ukMakerWarranty', '英国制造商保修（月）'),
      text('ukConsumerWarranty', '英国消费者保修（月）'),
      text('hotline', '求助热线联系方式'),
      text('shelfLife', '保质期（天）'),
    ],
  },
  {
    key: 'customs',
    label: '报关信息',
    fields: [
      text('declareNameCn', '中文报关名称', { required: true }),
      text('declareNameEn', '英文报关名称', { required: true }),
      text('exportValue', '出口申报价值', { required: true }),
      text('exportCurrency', '出口申报币种', { required: true }),
      text('hsExport', '出口海关编码', { required: true }),
      text('dealUnit', '成交单位', { required: true }),
      text('declareElements', '申报要素', { required: true }),
      text('sourcePlace', '境内货源地'),
      text('dutyMode', '征免'),
      text('declareNote', '申报说明'),
      text('customsAttr', '海关属性'),
      text('materialCn', '产品材质(中文)'),
      text('materialEn', '产品材质(英文)'),
      text('usageCn', '用途(中文)'),
      text('usageEn', '用途(英文)'),
    ],
  },
  {
    key: 'clearance',
    label: '清关信息',
    fields: [],
    table: 'clearance',
  },
  {
    key: 'hardware',
    label: '硬件参数信息',
    fields: [
      text('inputSpec', '输入'),
      text('outputSpec', '输出'),
      text('maxPower', '最大负载功率', { unit: 'W' }),
      text('maxCurrent', '最大负载电流', { unit: 'A' }),
    ],
  },
  {
    key: 'recycle',
    label: '产品回收信息',
    fields: [
      text('recycleWeight', '回收总包装重量', { unit: 'g' }),
      text('plasticWeight', '塑料重量', { unit: 'g' }),
      text('outerPaper', '外包装纸板重量', { unit: 'g' }),
      text('outerPlastic', '外包装塑料重量', { unit: 'g' }),
      text('paperWeight', '纸板重量', { unit: 'g' }),
    ],
  },
  {
    key: 'shipping',
    label: '装运信息',
    fields: [
      text('palletType', '托盘类型'),
      text('palletHeight', '托盘高度', { unit: 'm' }),
      text('palletWeight', '托盘重量', { unit: 'kg' }),
      text('palletLayerQty', '托盘单层箱数'),
      text('palletLayers', '托盘总层数'),
      text('palletLayerLength', '托盘单层长', { unit: 'm' }),
      text('palletLayerWidth', '托盘单层宽', { unit: 'm' }),
      text('palletLayerHeight', '托盘单层高', { unit: 'm' }),
    ],
  },
  {
    key: 'channel',
    label: '渠道资料信息',
    fields: [text('offlineChannelLink', '线下渠道资料链接')],
  },
  {
    key: 'combo',
    label: '组合SKU',
    fields: [],
    table: 'combo',
  },
];

const paneKeys = {
  all: SKU_PANES.map((item) => item.key),
  material: ['basic', 'pack', 'customs', 'clearance', 'shipping'],
  package: ['basic', 'pack', 'cert', 'recycle'],
  raw: ['basic', 'pack', 'warranty', 'customs', 'clearance', 'recycle'],
  semi: [
    'basic',
    'pack',
    'cert',
    'customs',
    'clearance',
    'hardware',
    'warranty',
  ],
};

export interface ProductTypeSeed {
  code: string;
  creatable: boolean;
  name: string;
  panes: string[];
  parentCode: string;
  shortCode: string;
}

export const PRODUCT_TYPE_SEED: ProductTypeSeed[] = [
  {
    code: 'SALE',
    creatable: false,
    name: '可销售',
    panes: [],
    parentCode: '',
    shortCode: 'SALE',
  },
  {
    code: 'SALE-PROD',
    creatable: false,
    name: '可销售产品',
    panes: paneKeys.all,
    parentCode: 'SALE',
    shortCode: 'SP',
  },
  {
    code: 'NRD',
    creatable: false,
    name: '非产研',
    panes: [],
    parentCode: '',
    shortCode: 'NRD',
  },
  {
    code: 'NRD-FG',
    creatable: true,
    name: '非产研成品',
    panes: paneKeys.all,
    parentCode: 'NRD',
    shortCode: 'FG',
  },
  {
    code: 'NRD-SFG',
    creatable: true,
    name: '非产研半成品',
    panes: paneKeys.semi,
    parentCode: 'NRD',
    shortCode: 'SFG',
  },
  {
    code: 'NRD-RM',
    creatable: true,
    name: '非产研原材料',
    panes: paneKeys.raw,
    parentCode: 'NRD',
    shortCode: 'RM',
  },
  {
    code: 'NRD-PKG',
    creatable: true,
    name: '非产研包材辅料',
    panes: paneKeys.package,
    parentCode: 'NRD',
    shortCode: 'PKG',
  },
  {
    code: 'MAT',
    creatable: false,
    name: '物料',
    panes: [],
    parentCode: '',
    shortCode: 'MAT',
  },
  {
    code: 'MAT-ITEM',
    creatable: false,
    name: '物料',
    panes: paneKeys.material,
    parentCode: 'MAT',
    shortCode: 'MT',
  },
];

export function paneByKey(key: string) {
  return SKU_PANES.find((item) => item.key === key);
}

export function blankProfile(panes: string[]) {
  const profile: Record<string, string> = {};
  for (const key of panes) {
    const pane = paneByKey(key);
    if (!pane || pane.table) {
      continue;
    }
    for (const field of pane.fields) {
      profile[field.key] = '';
    }
  }
  return profile;
}

/** 不可销售是综合采购物料，不挂售价和销售属性。 */
export const NON_SALE_FIELD_KEYS = new Set([
  'cleanMethod',
  'cycle',
  'exclusive',
  'exclusiveChannel',
  'exclusiveCountry',
  'inboxItems',
  'onlineName',
  'onlineSpec',
  'productManager',
  'retailCurrency',
  'retailPrice',
  'salesAttr',
  'salesRegion',
  'sellingPoint',
  'vocModel',
]);

export function omitNonSaleFields<T extends { key: string }>(
  items: T[],
  nonsale: boolean,
) {
  if (!nonsale) {
    return items;
  }
  return items.filter((item) => !NON_SALE_FIELD_KEYS.has(item.key));
}

export function panesFromSnapshot(
  items: Array<{
    auto?: boolean;
    key: string;
    kind: 'select' | 'text';
    label: string;
    options?: string[];
    plm?: boolean;
    projectKey: string;
    projectLabel: string;
    required?: boolean;
    table?: 'clearance' | 'combo';
    unit?: string;
  }>,
): SkuPane[] {
  const order: string[] = [];
  const map = new Map<string, SkuPane>();
  for (const item of items) {
    let pane = map.get(item.projectKey);
    if (!pane) {
      pane = {
        fields: [],
        key: item.projectKey,
        label: item.projectLabel,
        table: item.table,
      };
      map.set(item.projectKey, pane);
      order.push(item.projectKey);
    }
    if (item.table) {
      pane.table = item.table;
    }
    if (item.table && item.key === item.projectKey) {
      continue;
    }
    pane.fields.push({
      auto: item.auto,
      key: item.key,
      kind: item.kind,
      label: item.label,
      options: item.options,
      plm: item.plm,
      required: item.required,
      unit: item.unit,
    });
  }
  return order.flatMap((key) => {
    const pane = map.get(key);
    return pane ? [pane] : [];
  });
}

export function blankFromSnapshot(
  items: Array<{ key: string; projectKey: string; table?: string }>,
) {
  const profile: Record<string, string> = {};
  for (const item of items) {
    if (item.table && item.key === item.projectKey) {
      continue;
    }
    profile[item.key] = '';
  }
  return profile;
}

export const STATUS_TO_LIFECYCLE = {
  未上架: 'pending_shelf',
  在销售: 'on_sale',
  清仓中: 'clearance',
  已退市: 'delisted',
} as const;
