import type {
  ActionResult,
  AliasRecord,
  AliasType,
  ApprovalNode,
  ChangeOrder,
  ChangePayload,
  ChangeType,
  ClearanceLine,
  ComboLine,
  DistTask,
  Domain,
  FlowNodeTemplate,
  Governance,
  Lifecycle,
  LifeSystem,
  Msku,
  NonRdForm,
  PlmPayload,
  ProductClass,
  ProductSku,
  ProductType,
  RefItem,
  RefKind,
  Spu,
  SupplySku,
  TemplatePick,
  UnitConversion,
  WorkOrder,
} from './types';

import { computed, ref, watch } from 'vue';

import { defineStore } from 'pinia';

import { snapshotOf } from './catalog';
import {
  actorById,
  ACTORS,
  defaultActorId,
  DOMAIN_LABEL,
  SCHEMA_VERSION,
} from './constants';
import { ensureLifeConfig, LIFE_CATALOG } from './lifecycle-config';
import {
  controlOf,
  fmt,
  mapPlm,
  missingItems,
  normalize,
  nowIso,
  pct,
  productChecks,
  shiftHours,
  slaHours,
} from './rules';
import { createSeed } from './seed';
import { omitNonSaleFields, STATUS_TO_LIFECYCLE } from './sku-template';

const DB_KEY = 'root-mdm-db-v1';
const ACTOR_KEY = 'root-mdm-actor';

function isDomain(value: Domain | undefined): value is Domain {
  return value !== undefined;
}

function isCode(value: string | undefined): value is string {
  return typeof value === 'string' && value !== '';
}

const FIELD_DOMAIN: Record<string, Domain> = {
  bizStatus: 'sales',
  boxSpec: 'supply',
  brandCode: 'rd',
  categoryCode: 'rd',
  certRefs: 'quality',
  channelHint: 'sales',
  gtin: 'mdm',
  hsCode: 'finance',
  name: 'rd',
  quote: 'purchase',
  shop: 'sales',
  site: 'sales',
  spec: 'rd',
  supplierName: 'supply',
  uom: 'supply',
};

function fail(message: string): ActionResult {
  return { message, ok: false };
}

function ok(message: string, id?: string, extra?: string[]): ActionResult {
  return { extra, id, message, ok: true };
}

function dbNeedsReseed(parsed: ReturnType<typeof createSeed>) {
  const skus = parsed.productSkus;
  return (
    parsed.schema !== SCHEMA_VERSION ||
    !Array.isArray(parsed.productTypes) ||
    !Array.isArray(parsed.skuCategories) ||
    !Array.isArray(parsed.fieldTemplates) ||
    !Array.isArray(parsed.productClasses) ||
    !Array.isArray(parsed.unitConversions) ||
    !Array.isArray(skus) ||
    skus.length === 0 ||
    skus.some((item) => !item.categoryPath?.length) ||
    !skus.some((item) => item.code === 'PMAT-SCREW-01')
  );
}

function loadDb() {
  if (typeof localStorage === 'undefined') {
    return createSeed();
  }
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) {
      return createSeed();
    }
    const parsed = JSON.parse(raw) as ReturnType<typeof createSeed>;
    if (dbNeedsReseed(parsed)) {
      return createSeed();
    }
    ensureLifeConfig(parsed);
    return parsed;
  } catch {
    return createSeed();
  }
}

export const useMdmStore = defineStore('root-mdm', () => {
  const db = ref(loadDb());
  const actorId = ref(
    typeof localStorage === 'undefined'
      ? 'mdm'
      : localStorage.getItem(ACTOR_KEY) || 'mdm',
  );

  function actor() {
    return actorById(actorId.value);
  }

  function actorLabel() {
    const current = actor();
    return `${current.name}/${current.role}`;
  }

  function nextId(prefix: string) {
    const current = db.value.seq[prefix] ?? 1;
    db.value.seq[prefix] = current + 1;
    return `${prefix}-${String(current).padStart(4, '0')}`;
  }

  function audit(
    action: string,
    objectType: string,
    objectCode: string,
    detail: string,
  ) {
    db.value.logs.unshift({
      action,
      actor: actorLabel(),
      at: nowIso(),
      detail,
      id: nextId('LOG'),
      objectCode,
      objectType,
    });
    if (db.value.logs.length > 400) {
      db.value.logs.length = 400;
    }
  }

  function poolCheck(code: string): ActionResult {
    const folded = code.trim().toUpperCase();
    if (!folded) {
      return fail('编码不能为空');
    }
    const masters = [
      ...db.value.spus,
      ...db.value.productSkus,
      ...db.value.supplySkus,
      ...db.value.mskus,
    ].filter((item) => item.governance !== 'rejected');
    const hit = masters.find((item) => item.code.toUpperCase() === folded);
    if (hit) {
      return fail(`号池已存在主码 ${hit.code}，不能重复建码`);
    }
    const alias = db.value.aliases.find(
      (item) => item.aliasCode.toUpperCase() === folded,
    );
    if (alias) {
      return fail(
        `${folded} 已是别名，指向 ${alias.masterCode}，不能写入主码字段`,
      );
    }
    return ok('号池未占用');
  }

  function gtinUsed(gtin: string, except?: string) {
    if (!gtin) {
      return '';
    }
    const hit = db.value.productSkus.find(
      (item) =>
        item.gtin === gtin &&
        item.code !== except &&
        item.governance !== 'rejected',
    );
    return hit?.code ?? '';
  }

  function refList(kind: RefKind) {
    const table = {
      attribute: db.value.attributes,
      brand: db.value.brands,
      category: db.value.categories,
      color: db.value.colors,
      size: db.value.sizes,
      unit: db.value.units,
    };
    return table[kind];
  }

  function materialize(nodes: FlowNodeTemplate[]): ApprovalNode[] {
    const first = Math.min(...nodes.map((item) => item.group));
    return nodes.map((item, index) => ({
      actorId: item.actorId || defaultActorId(item.domain),
      actorName: '',
      assignMode: item.assignMode ?? 'role',
      at: '',
      domain: item.domain,
      group: item.group,
      id: `N${index + 1}`,
      mode: item.mode,
      remark: '',
      roleName: item.roleName,
      status: item.group === first ? 'pending' : 'waiting',
    }));
  }

  function makeOrder(
    type: ChangeType,
    title: string,
    summary: string,
    targetCode: string,
    payload: ChangePayload,
    nodes: FlowNodeTemplate[],
  ) {
    const order: ChangeOrder = {
      createdAt: nowIso(),
      createdBy: actorLabel(),
      id: nextId('CH'),
      logs: [
        {
          action: '提交',
          actor: actorLabel(),
          at: nowIso(),
          remark: summary,
        },
      ],
      nodes: materialize(nodes),
      payload,
      status: 'approving',
      summary,
      targetCode,
      title,
      type,
    };
    db.value.changeOrders.unshift(order);
    audit('提交审批', 'changeOrder', order.id, summary);
    return order;
  }

  function supplementOrders(code: string) {
    return db.value.workOrders.filter(
      (item) => item.targetCode === code && item.kind === 'supplement',
    );
  }

  function downstreamBlocked(code: string) {
    const orders = supplementOrders(code);
    if (orders.length === 0) {
      return false;
    }
    return orders.some((item) => item.status !== 'done');
  }

  function distribute(
    masterCode: string,
    masterType: DistTask['masterType'],
    version: number,
  ) {
    if (masterType === 'productSku' && downstreamBlocked(masterCode)) {
      return;
    }
    const targets =
      masterType === 'msku' ? ['电商中台'] : ['WMS', '电商中台', '关务'];
    for (const targetSystem of targets) {
      const idempotencyKey = `${masterCode}@v${version}->${targetSystem}`;
      if (
        db.value.tasks.some((item) => item.idempotencyKey === idempotencyKey)
      ) {
        continue;
      }
      db.value.tasks.unshift({
        createdAt: nowIso(),
        diffWorkOrderId: '',
        id: nextId('DIST'),
        idempotencyKey,
        masterCode,
        masterType,
        receiptAt: '',
        receiptNote: '',
        status: 'pending',
        targetSystem,
        version,
      });
    }
  }

  function bumpProduct(sku: ProductSku, reason: string) {
    sku.updatedAt = nowIso();
    if (!sku.authoritative || sku.governance !== 'active') {
      return;
    }
    sku.version += 1;
    distribute(sku.code, 'productSku', sku.version);
    audit('主档升版', 'productSku', sku.code, `${reason}，版本 ${sku.version}`);
  }

  function activateCode(code: string) {
    const now = nowIso();
    const spu = db.value.spus.find((item) => item.code === code);
    if (spu && spu.governance === 'approving') {
      spu.governance = 'active';
      spu.authoritative = true;
      spu.version = Math.max(spu.version, 1);
      spu.updatedAt = now;
    }
    const sku = db.value.productSkus.find((item) => item.code === code);
    if (sku && sku.governance === 'approving') {
      sku.governance = 'active';
      sku.authoritative = true;
      sku.version = Math.max(sku.version, 1);
      sku.updatedAt = now;
      distribute(sku.code, 'productSku', sku.version);
    }
    const supply = db.value.supplySkus.find((item) => item.code === code);
    if (supply && supply.governance === 'approving') {
      supply.governance = 'active';
      supply.authoritative = true;
      supply.version = Math.max(supply.version, 1);
      supply.updatedAt = now;
      distribute(supply.code, 'supplySku', supply.version);
    }
    const msku = db.value.mskus.find((item) => item.code === code);
    if (msku && msku.governance === 'approving') {
      msku.governance = 'active';
      msku.authoritative = true;
      msku.version = Math.max(msku.version, 1);
      msku.updatedAt = now;
      distribute(msku.code, 'msku', msku.version);
    }
  }

  function rejectCode(code: string) {
    const rows = [
      ...db.value.spus,
      ...db.value.productSkus,
      ...db.value.supplySkus,
      ...db.value.mskus,
    ];
    const row = rows.find((item) => item.code === code);
    if (row && (row.governance === 'approving' || row.governance === 'draft')) {
      row.governance = 'rejected' as Governance;
      row.authoritative = false;
      row.updatedAt = nowIso();
    }
  }

  function payloadCodes(payload: ChangePayload) {
    return [
      payload.spuCode,
      payload.skuCode,
      ...(payload.supplyCodes ?? []),
      ...(payload.mskuCodes ?? []),
      payload.supply?.code,
      payload.msku?.code,
    ].filter((item) => isCode(item));
  }

  function applyPatch(
    targetType: string,
    targetCode: string,
    patch: Record<string, string>,
  ) {
    if ('lifecycle' in patch) {
      return fail('生命周期不通过字段补丁修改');
    }
    if (patch.gtin) {
      const used = gtinUsed(patch.gtin, targetCode);
      if (used) {
        return fail(`GTIN 与 ${used} 重复`);
      }
    }
    if (targetType === 'productSku') {
      const sku = db.value.productSkus.find((item) => item.code === targetCode);
      if (!sku) {
        return fail('产品 SKU 不存在');
      }
      for (const [key, value] of Object.entries(patch)) {
        if (key === 'certRefs') {
          sku.certRefs.push({
            name: 'QMS引用',
            qmsId: value,
            status: '待核验',
          });
        } else if (key in sku && key !== 'certRefs') {
          Reflect.set(sku, key, value);
        }
      }
      bumpProduct(sku, '变更回写');
      return ok('已回写产品 SKU');
    }
    if (targetType === 'spu') {
      const spu = db.value.spus.find((item) => item.code === targetCode);
      if (!spu) {
        return fail('SPU 不存在');
      }
      if (patch.name) {
        spu.name = patch.name;
      }
      if (patch.brandCode) {
        spu.brandCode = patch.brandCode;
      }
      if (patch.categoryCode) {
        spu.categoryCode = patch.categoryCode;
      }
      spu.updatedAt = nowIso();
      if (spu.authoritative) {
        spu.version += 1;
      }
      for (const sku of db.value.productSkus.filter(
        (item) => item.spuCode === spu.code && item.authoritative,
      )) {
        bumpProduct(sku, 'SPU 引用变更');
      }
      return ok('已回写 SPU');
    }
    if (targetType === 'supplySku') {
      const supply = db.value.supplySkus.find(
        (item) => item.code === targetCode,
      );
      if (!supply) {
        return fail('供应链 SKU 不存在');
      }
      if (patch.boxSpec) {
        supply.boxSpec = patch.boxSpec;
      }
      if (patch.supplierName) {
        supply.supplierName = patch.supplierName;
      }
      if (patch.uom) {
        supply.uom = patch.uom;
      }
      if (patch.bizStatus) {
        supply.bizStatus = patch.bizStatus;
      }
      if (patch.quote) {
        supply.quote = Number(patch.quote);
      }
      supply.updatedAt = nowIso();
      if (supply.authoritative) {
        supply.version += 1;
        distribute(supply.code, 'supplySku', supply.version);
      }
      return ok('已回写供应链 SKU');
    }
    if (targetType === 'msku') {
      const msku = db.value.mskus.find((item) => item.code === targetCode);
      if (!msku) {
        return fail('MSKU 不存在');
      }
      if (patch.bizStatus) {
        msku.bizStatus = patch.bizStatus;
      }
      if (patch.shop) {
        msku.shop = patch.shop;
      }
      if (patch.site) {
        msku.site = patch.site;
      }
      msku.updatedAt = nowIso();
      if (msku.authoritative) {
        msku.version += 1;
        distribute(msku.code, 'msku', msku.version);
      }
      return ok('已回写 MSKU 关联，上下架状态未改');
    }
    return fail('未知对象');
  }

  function applySkuExtras(order: ChangeOrder) {
    if (
      !order.payload.profile &&
      !order.payload.clearanceLines &&
      !order.payload.comboLines
    ) {
      return false;
    }
    const sku = db.value.productSkus.find(
      (item) => item.code === (order.payload.skuCode || order.targetCode),
    );
    if (!sku) {
      return false;
    }
    if (order.payload.profile) {
      sku.profile = { ...sku.profile, ...order.payload.profile };
      const mapped =
        STATUS_TO_LIFECYCLE[
          sku.profile.skuStatus as keyof typeof STATUS_TO_LIFECYCLE
        ];
      if (mapped && sku.track !== 'rd') {
        sku.lifecycle = mapped;
      }
    }
    if (order.payload.clearanceLines) {
      sku.clearanceLines = order.payload.clearanceLines.map((item) => ({
        ...item,
      }));
    }
    if (order.payload.comboLines) {
      sku.comboLines = order.payload.comboLines.map((item) => ({ ...item }));
    }
    sku.updatedAt = nowIso();
    return true;
  }

  function applyOrder(order: ChangeOrder) {
    if (
      order.type === 'create_non_rd' ||
      order.type === 'intake_rd' ||
      order.type === 'derive' ||
      order.type === 'supply_create' ||
      order.type === 'msku_bind'
    ) {
      for (const code of payloadCodes(order.payload)) {
        activateCode(code);
      }
      if (order.type === 'derive') {
        const derived = db.value.productSkus.find(
          (item) => item.code === order.payload.skuCode,
        );
        if (derived?.derivedFrom) {
          for (const pack of db.value.packages.filter(
            (item) => item.productSkuCode === derived.derivedFrom,
          )) {
            const copied = db.value.packages.some(
              (item) =>
                item.productSkuCode === derived.code &&
                item.inheritedFrom === pack.id,
            );
            if (!copied) {
              db.value.packages.unshift({
                id: nextId('PK'),
                inheritedFrom: pack.id,
                level: pack.level,
                productSkuCode: derived.code,
                spec: pack.spec,
              });
            }
          }
        }
      }
      return ok('审批通过，主档已生效并生成分发任务');
    }
    if (order.type === 'alias_bind' && order.payload.alias) {
      db.value.aliases.unshift(order.payload.alias);
      return ok('别名已挂到主码');
    }
    if (order.type === 'relation') {
      if (order.payload.packageRel) {
        db.value.packages.unshift(order.payload.packageRel);
      }
      if (order.payload.substitute) {
        db.value.substitutes.unshift(order.payload.substitute);
      }
      if (order.payload.combo) {
        db.value.combos.unshift(order.payload.combo);
      }
      return ok('关系已写入');
    }
    if (order.type === 'lifecycle_non_rd') {
      const sku = db.value.productSkus.find(
        (item) => item.code === order.targetCode,
      );
      const lifecycle = order.payload.patch?.lifecycle as Lifecycle | undefined;
      if (!sku || !lifecycle) {
        return fail('状态变更缺少目标');
      }
      sku.lifecycle = lifecycle;
      bumpProduct(sku, '非产研状态审批');
      return ok('生命周期已更新');
    }
    if (order.type === 'ai_accept' && order.payload.action === 'reject_draft') {
      rejectCode(order.payload.skuCode || order.targetCode);
      return ok('重复草稿已驳回，权威主档保持不变');
    }
    const extras = applySkuExtras(order);
    if (
      order.payload.patch &&
      order.payload.targetType &&
      order.payload.targetCode
    ) {
      return applyPatch(
        order.payload.targetType,
        order.payload.targetCode,
        order.payload.patch,
      );
    }
    if (extras) {
      const sku = db.value.productSkus.find(
        (item) => item.code === (order.payload.skuCode || order.targetCode),
      );
      if (sku) {
        bumpProduct(sku, '资料回写');
      }
      return ok('已回写 SKU 资料');
    }
    return ok('审批已通过');
  }

  function openMissing(sku: ProductSku) {
    const spu = db.value.spus.find((item) => item.code === sku.spuCode);
    const supplies = db.value.supplySkus.filter(
      (item) => item.productSkuCode === sku.code,
    );
    const missing = missingItems(sku, spu, supplies);
    const ids: string[] = [];
    const domains = [...new Set(missing.map((item) => item.domain))];
    for (const domain of domains) {
      const exists = db.value.workOrders.some(
        (item) =>
          item.targetCode === sku.code &&
          item.domain === domain &&
          item.kind === 'missing_field' &&
          !['done', 'rejected'].includes(item.status),
      );
      if (exists) {
        continue;
      }
      const fields = missing.filter((item) => item.domain === domain);
      const hours = slaHours(domain);
      const due = shiftHours(hours);
      const order: WorkOrder = {
        createdAt: nowIso(),
        domain,
        dueAt: due,
        escalateLevel: 0,
        fields: fields.map((item) => ({
          hint: item.hint,
          key: item.key,
          label: item.label,
          required: item.required,
          value: '',
        })),
        finishedAt: '',
        id: nextId('WO'),
        kind: 'missing_field',
        logs: [
          {
            action: '按领域拆单',
            actor: '系统',
            at: nowIso(),
            remark: fields.map((item) => item.label).join('、'),
          },
        ],
        onTime: null,
        originDueAt: due,
        slaHours: hours,
        status: 'open',
        targetCode: sku.code,
        targetType: 'productSku',
        title: `补齐${fields.map((item) => item.label).join('、')} · ${sku.name}`,
      };
      db.value.workOrders.unshift(order);
      ids.push(order.id);
    }
    return ids;
  }

  function openSupplements(sku: ProductSku) {
    const paneDomain: Record<string, Domain> = {
      battery: 'quality',
      cert: 'quality',
      channel: 'sales',
      charger: 'quality',
      clearance: 'finance',
      combo: 'mdm',
      customs: 'finance',
      hardware: 'rd',
      pack: 'supply',
      recycle: 'quality',
      shipping: 'supply',
      warranty: 'quality',
    };
    const template = db.value.fieldTemplates.find(
      (item) => item.code === 'TPL-RD',
    );
    const snapshot = sku.fieldSnapshot?.length
      ? sku.fieldSnapshot
      : (template?.versions.find(
          (item) => item.version === template.currentVersion,
        )?.snapshot ?? []);
    const panes = new Map<string, { fields: typeof snapshot; label: string }>();
    for (const item of snapshot) {
      if (item.projectKey === 'basic') {
        continue;
      }
      const pane = panes.get(item.projectKey) ?? {
        fields: [],
        label: item.projectLabel,
      };
      if (!(item.table && item.key === item.projectKey)) {
        pane.fields.push(item);
      }
      panes.set(item.projectKey, pane);
    }
    const ids: string[] = [];
    for (const [paneKey, pane] of panes) {
      const exists = db.value.workOrders.some(
        (item) =>
          item.targetCode === sku.code &&
          item.kind === 'supplement' &&
          item.paneKey === paneKey &&
          item.status !== 'rejected',
      );
      if (exists) {
        continue;
      }
      const domain = paneDomain[paneKey] ?? 'mdm';
      const source = pane.fields.filter((item) => !item.auto);
      const hasRequired = source.some((item) => item.required);
      const fields =
        source.length > 0
          ? source.map((item) => ({
              hint: '产研基本信息已下发，本页签由责任域补充',
              key: item.key,
              label: item.label,
              required: hasRequired ? Boolean(item.required) : true,
              value: sku.profile?.[item.key] ?? '',
            }))
          : [
              {
                hint: '产研基本信息已下发，本页签由责任域补充',
                key: `${paneKey}Note`,
                label: `${pane.label}说明`,
                required: true,
                value: '',
              },
            ];
      const hours = slaHours(domain);
      const due = shiftHours(hours);
      const order: WorkOrder = {
        createdAt: nowIso(),
        domain,
        dueAt: due,
        escalateLevel: 0,
        fields,
        finishedAt: '',
        id: nextId('WO'),
        kind: 'supplement',
        logs: [
          {
            action: '按页签拆补充单',
            actor: '系统',
            at: nowIso(),
            remark: '基本信息不建补充单',
          },
        ],
        onTime: null,
        originDueAt: due,
        paneKey,
        paneLabel: pane.label,
        slaHours: hours,
        status: 'open',
        targetCode: sku.code,
        targetType: 'productSku',
        title: `补充${pane.label} · ${sku.name}`,
      };
      db.value.workOrders.unshift(order);
      ids.push(order.id);
    }
    return ids;
  }

  function publishSku(code: string) {
    const sku = db.value.productSkus.find((item) => item.code === code);
    if (!sku) {
      return fail('产品 SKU 不存在');
    }
    if (!sku.authoritative || sku.governance !== 'active') {
      return fail('审批未通过，不能发布下游');
    }
    if (downstreamBlocked(code)) {
      const pending = supplementOrders(code)
        .filter((item) => item.status !== 'done')
        .map((item) => item.paneLabel || item.title);
      return fail(`还有页签未补充完成：${pending.join('、')}`);
    }
    const before = db.value.tasks.length;
    distribute(sku.code, 'productSku', Math.max(sku.version, 1));
    if (db.value.tasks.length === before) {
      return ok('下游已发布过，未重复下发');
    }
    audit('发布下游', 'productSku', sku.code, `版本 ${sku.version}`);
    return ok('已发布下游');
  }

  function previewNonRd(form: NonRdForm) {
    const errors: string[] = [];
    const skuCode = form.skuCode.trim().toUpperCase();
    const supplyCode = `${skuCode}-${form.supplierCode.trim().toUpperCase()}`;
    const checked = poolCheck(skuCode);
    if (!checked.ok) {
      errors.push(checked.message);
    }
    if (!form.skuName.trim() || !form.spec.trim()) {
      errors.push('产品 SKU 需要名称和规格');
    }
    if (form.spuMode === 'new') {
      const spuCode = form.spuCode.trim().toUpperCase();
      const spuHit = poolCheck(spuCode);
      if (!spuHit.ok) {
        errors.push(spuHit.message);
      }
      if (!form.spuName.trim() || !form.brandCode || !form.categoryCode) {
        errors.push('新建 SPU 需要名称、品牌和类目');
      }
    } else {
      const spu = db.value.spus.find(
        (item) => item.code === form.spuCode && item.governance !== 'rejected',
      );
      if (!spu) {
        errors.push('供应链 SKU 与产品 SKU 都必须挂到有效 SPU');
      }
    }
    if (
      !form.supplierName.trim() ||
      !form.supplierCode.trim() ||
      !form.boxSpec.trim() ||
      !(Number(form.quote) > 0) ||
      !form.uom
    ) {
      errors.push(
        '非产研建码必须同时创建供应链 SKU：供应商、箱规、报价、计量单位',
      );
    } else {
      const supplyHit = poolCheck(supplyCode);
      if (!supplyHit.ok) {
        errors.push(supplyHit.message);
      }
    }
    if (form.mskuCode.trim()) {
      const mskuHit = poolCheck(form.mskuCode.trim().toUpperCase());
      if (!mskuHit.ok) {
        errors.push(mskuHit.message);
      }
      if (!form.shop.trim() || !form.site.trim()) {
        errors.push('绑定 MSKU 需要店铺和站点');
      }
    }
    const used = gtinUsed(form.gtin.trim());
    if (used) {
      errors.push(`GTIN 与 ${used} 重复，号池不允许一物多码`);
    }
    const ghost: ProductSku = {
      authoritative: false,
      certRefs: form.certQmsId.trim()
        ? [{ name: 'QMS引用', qmsId: form.certQmsId.trim(), status: '待核验' }]
        : [],
      channelHint: form.channelHint,
      code: skuCode,
      colorCode: form.colorCode,
      createdAt: '',
      derivedFrom: '',
      governance: 'approving',
      gtin: form.gtin.trim(),
      hsCode: form.hsCode.trim(),
      lifecycle: 'pending_shelf',
      name: form.skuName.trim(),
      plmCode: '',
      plmStatus: '',
      sizeCode: form.sizeCode,
      source: 'center',
      spec: form.spec.trim(),
      spuCode:
        form.spuMode === 'new'
          ? form.spuCode.trim().toUpperCase()
          : form.spuCode,
      track: 'non_rd',
      updatedAt: '',
      version: 0,
    };
    const spu = db.value.spus.find((item) => item.code === ghost.spuCode);
    const virtualSpu: Spu | undefined =
      form.spuMode === 'new'
        ? {
            authoritative: false,
            brandCode: form.brandCode,
            categoryCode: form.categoryCode,
            code: ghost.spuCode,
            createdAt: '',
            governance: 'approving',
            name: form.spuName,
            source: 'center',
            track: 'non_rd',
            updatedAt: '',
            version: 0,
          }
        : spu;
    const virtualSupply: SupplySku[] =
      form.supplierName.trim() && form.boxSpec.trim()
        ? [
            {
              authoritative: false,
              bizStatus: '待确认',
              boxSpec: form.boxSpec.trim(),
              code: supplyCode,
              createdAt: '',
              governance: 'approving',
              inheritedFrom: '',
              productSkuCode: skuCode,
              quote: Number(form.quote),
              supplierCode: form.supplierCode.trim().toUpperCase(),
              supplierName: form.supplierName.trim(),
              uom: form.uom,
              updatedAt: '',
              version: 0,
            },
          ]
        : [];
    return {
      errors,
      missing: missingItems(ghost, virtualSpu, virtualSupply),
      skuCode,
      supplyCode,
    };
  }

  function createNonRdSpu(payload: {
    brandCode: string;
    categoryCode: string;
    name: string;
  }) {
    const name = payload.name.trim();
    if (!name) {
      return fail('请填写 SPU 名称');
    }
    if (!payload.brandCode || !payload.categoryCode) {
      return fail('请选择品牌和类目');
    }
    const current = db.value.seq.SPU ?? 1;
    db.value.seq.SPU = current + 1;
    const code = `SPU-NRD-${String(current).padStart(3, '0')}`;
    const hit = poolCheck(code);
    if (!hit.ok) {
      return hit;
    }
    const now = nowIso();
    db.value.spus.unshift({
      authoritative: true,
      brandCode: payload.brandCode,
      categoryCode: payload.categoryCode,
      code,
      createdAt: now,
      governance: 'active',
      name,
      source: 'center',
      track: 'non_rd',
      updatedAt: now,
      version: 1,
    });
    audit('创建', 'spu', code, `非产研 SPU「${name}」在商品中心创建`);
    return ok(`已创建非产研 SPU ${code}`);
  }

  function createNonRd(form: NonRdForm) {
    const preview = previewNonRd(form);
    if (preview.errors.length > 0) {
      return fail(preview.errors[0] ?? '校验未通过');
    }
    const now = nowIso();
    const spuCode =
      form.spuMode === 'new' ? form.spuCode.trim().toUpperCase() : form.spuCode;
    if (form.spuMode === 'new') {
      db.value.spus.unshift({
        authoritative: false,
        brandCode: form.brandCode,
        categoryCode: form.categoryCode,
        code: spuCode,
        createdAt: now,
        governance: 'approving',
        name: form.spuName.trim(),
        source: 'center',
        track: 'non_rd',
        updatedAt: now,
        version: 0,
      });
    }
    const sku: ProductSku = {
      authoritative: false,
      certRefs: form.certQmsId.trim()
        ? [{ name: 'QMS引用', qmsId: form.certQmsId.trim(), status: '待核验' }]
        : [],
      channelHint: form.channelHint.trim(),
      code: preview.skuCode,
      colorCode: form.colorCode,
      createdAt: now,
      derivedFrom: '',
      governance: 'approving',
      gtin: form.gtin.trim(),
      hsCode: form.hsCode.trim(),
      lifecycle: 'pending_shelf',
      name: form.skuName.trim(),
      plmCode: '',
      plmStatus: '',
      sizeCode: form.sizeCode,
      source: 'center',
      spec: form.spec.trim(),
      spuCode,
      track: 'non_rd',
      updatedAt: now,
      version: 0,
    };
    db.value.productSkus.unshift(sku);
    db.value.supplySkus.unshift({
      authoritative: false,
      bizStatus: '待确认',
      boxSpec: form.boxSpec.trim(),
      code: preview.supplyCode,
      createdAt: now,
      governance: 'approving',
      inheritedFrom: '',
      productSkuCode: sku.code,
      quote: Number(form.quote),
      supplierCode: form.supplierCode.trim().toUpperCase(),
      supplierName: form.supplierName.trim(),
      uom: form.uom,
      updatedAt: now,
      version: 0,
    });
    const mskuCodes: string[] = [];
    if (form.mskuCode.trim()) {
      const mskuCode = form.mskuCode.trim().toUpperCase();
      mskuCodes.push(mskuCode);
      db.value.mskus.unshift({
        authoritative: false,
        bizStatus: '未上架',
        code: mskuCode,
        createdAt: now,
        governance: 'approving',
        listingStatus: '由电商中台维护',
        productSkuCode: sku.code,
        shop: form.shop.trim(),
        site: form.site.trim().toUpperCase(),
        supplySkuCode: preview.supplyCode,
        updatedAt: now,
        version: 0,
      });
    }
    const flow = db.value.flows.find((item) => item.code === 'NON_RD_CREATE');
    const order = makeOrder(
      'create_non_rd',
      `非产研建码 · ${sku.name}`,
      '非产研物料从商品中心唯一入口建码，已占用号池并等待审批',
      sku.code,
      {
        mskuCodes,
        skuCode: sku.code,
        spuCode: form.spuMode === 'new' ? spuCode : '',
        supplyCodes: [preview.supplyCode],
      },
      flow?.nodes ?? [],
    );
    const workIds = openMissing(sku);
    return ok(
      workIds.length > 0
        ? `已提交 ${order.id}，并按领域拆出 ${workIds.length} 张补录工单`
        : `已提交 ${order.id}`,
      order.id,
      workIds,
    );
  }

  function intakePlm(payloadId: string) {
    const payload = db.value.payloads.find((item) => item.id === payloadId);
    if (!payload || payload.status !== 'pending') {
      return fail('没有待接入的 PLM 报文');
    }
    const skuCode = payload.plmCode.trim().toUpperCase();
    const checked = poolCheck(skuCode);
    if (!checked.ok) {
      return checked;
    }
    const used = gtinUsed(payload.gtin);
    if (used) {
      return fail(`GTIN 与 ${used} 重复`);
    }
    const spuCode = `SPU-${skuCode}`;
    const spuHit = poolCheck(spuCode);
    if (!spuHit.ok) {
      return spuHit;
    }
    const supplyCode = payload.supplierCode
      ? `${skuCode}-${payload.supplierCode}`
      : '';
    if (supplyCode) {
      const supplyHit = poolCheck(supplyCode);
      if (!supplyHit.ok) {
        return supplyHit;
      }
    }
    const mapped = mapPlm('', payload.plmStatus);
    const now = nowIso();
    db.value.spus.unshift({
      authoritative: false,
      brandCode: payload.brandCode,
      categoryCode: payload.categoryCode,
      code: spuCode,
      createdAt: now,
      governance: 'approving',
      name: payload.name,
      source: 'plm',
      track: 'rd',
      updatedAt: now,
      version: 0,
    });
    const rdTemplate = db.value.fieldTemplates.find(
      (item) => item.code === 'TPL-RD',
    );
    const rdVersion = rdTemplate?.versions.find(
      (item) => item.version === rdTemplate.currentVersion,
    );
    const sku: ProductSku = {
      authoritative: false,
      categoryPath: ['RD', 'SALE', 'MAT'],
      certRefs: payload.certs.map((item) => ({ ...item })),
      channelHint: '',
      code: skuCode,
      codeRuleCode: 'RD-MAT',
      colorCode: '',
      createdAt: now,
      derivedFrom: '',
      fieldSnapshot: rdVersion?.snapshot.map((item) => ({
        ...item,
        options: item.options ? [...item.options] : undefined,
      })),
      governance: 'approving',
      gtin: payload.gtin,
      hsCode: payload.hsCode,
      lifecycle: mapped.next ?? 'pending_shelf',
      name: payload.name,
      plmCode: payload.plmCode,
      plmStatus: payload.plmStatus,
      profile: {
        brand: payload.brandCode,
        modelName: payload.spec,
        skuCode,
        skuNameCn: payload.name,
        skuNameEn: payload.name,
      },
      sizeCode: '',
      skuTypeCode: 'MAT',
      source: 'plm',
      spec: payload.spec,
      spuCode,
      templateCode: rdTemplate?.code,
      templateVersion: rdVersion?.version,
      track: 'rd',
      updatedAt: now,
      version: 0,
    };
    db.value.productSkus.unshift(sku);
    const supplyCodes: string[] = [];
    if (
      supplyCode &&
      payload.supplierName &&
      payload.boxSpec &&
      payload.quote > 0
    ) {
      supplyCodes.push(supplyCode);
      db.value.supplySkus.unshift({
        authoritative: false,
        bizStatus: '待确认',
        boxSpec: payload.boxSpec,
        code: supplyCode,
        createdAt: now,
        governance: 'approving',
        inheritedFrom: '',
        productSkuCode: skuCode,
        quote: payload.quote,
        supplierCode: payload.supplierCode,
        supplierName: payload.supplierName,
        uom: payload.uom || 'PCS',
        updatedAt: now,
        version: 0,
      });
    }
    payload.status = 'intaken';
    const flow = db.value.flows.find((item) => item.code === 'RD_INTAKE');
    const order = makeOrder(
      'intake_rd',
      `产研下发接入 · ${payload.name}`,
      mapped.next ? mapped.reason : `${mapped.reason}。新建先落待上架`,
      skuCode,
      { skuCode, spuCode, supplyCodes },
      flow?.nodes ?? [],
    );
    const workIds = openSupplements(sku);
    audit('接入 PLM', 'productSku', skuCode, payload.id);
    return ok(`已接入并提交 ${order.id}`, order.id, workIds);
  }

  function addPayload(input: Omit<PlmPayload, 'id' | 'receivedAt' | 'status'>) {
    const checked = poolCheck(input.plmCode);
    if (!checked.ok) {
      return checked;
    }
    const payload: PlmPayload = {
      ...input,
      plmCode: input.plmCode.trim().toUpperCase(),
      id: nextId('PLM'),
      receivedAt: nowIso(),
      status: 'pending',
    };
    db.value.payloads.unshift(payload);
    audit('接收报文', 'plm', payload.id, payload.name);
    return ok('已接收 PLM 报文，尚未建码', payload.id);
  }

  function syncPlm(code: string, plmStatus: string) {
    const sku = db.value.productSkus.find((item) => item.code === code);
    if (!sku || sku.governance === 'rejected') {
      return fail('产品 SKU 不存在');
    }
    if (sku.track !== 'rd') {
      return fail('非产研物料没有 PLM 状态源，请走状态变更审批');
    }
    const mapped = mapPlm(sku.lifecycle, plmStatus);
    sku.plmStatus = plmStatus;
    sku.updatedAt = nowIso();
    if (!mapped.next || mapped.next === sku.lifecycle) {
      audit('PLM同步', 'productSku', code, mapped.reason);
      return ok(mapped.reason);
    }
    sku.lifecycle = mapped.next;
    bumpProduct(sku, mapped.reason);
    return ok(`${mapped.reason}，当前为 ${sku.lifecycle}`);
  }

  function derive(sourceCode: string, newCodeRaw: string, newName: string) {
    const source = db.value.productSkus.find(
      (item) => item.code === sourceCode,
    );
    if (!source || !source.authoritative) {
      return fail('请选择已生效的来源产品 SKU');
    }
    const newCode = newCodeRaw.trim().toUpperCase();
    const checked = poolCheck(newCode);
    if (!checked.ok) {
      return checked;
    }
    if (!newName.trim()) {
      return fail('请填写衍生名称');
    }
    const supplies = db.value.supplySkus.filter(
      (item) =>
        item.productSkuCode === source.code && item.governance !== 'rejected',
    );
    const supplyCodes = supplies.map(
      (item) => `${newCode}-${item.supplierCode}`,
    );
    for (const code of supplyCodes) {
      const hit = poolCheck(code);
      if (!hit.ok) {
        return hit;
      }
    }
    const now = nowIso();
    db.value.productSkus.unshift({
      ...source,
      authoritative: false,
      certRefs: source.certRefs.map((item) => ({ ...item })),
      code: newCode,
      createdAt: now,
      derivedFrom: source.code,
      governance: 'approving',
      lifecycle: 'pending_shelf',
      name: newName.trim(),
      plmCode: '',
      plmStatus: source.track === 'rd' ? '设计中' : '',
      updatedAt: now,
      version: 0,
    });
    supplies.forEach((item, index) => {
      db.value.supplySkus.unshift({
        ...item,
        authoritative: false,
        code: supplyCodes[index] ?? `${newCode}-S`,
        createdAt: now,
        governance: 'approving',
        inheritedFrom: item.code,
        productSkuCode: newCode,
        updatedAt: now,
        version: 0,
      });
    });
    const flow = db.value.flows.find((item) => item.code === 'DERIVE');
    const order = makeOrder(
      'derive',
      `衍生建码 · ${newName.trim()}`,
      `来源 ${source.code}。已继承供应商、箱规、报价、包装和认证引用，未建立新旧编码映射`,
      newCode,
      { skuCode: newCode, supplyCodes },
      flow?.nodes ?? [],
    );
    return ok(`已提交衍生审批 ${order.id}`, order.id);
  }

  function applyRule(pattern: string, l3: string, seq: number) {
    return pattern
      .split('{L3}')
      .join(l3)
      .split('{SEQ}')
      .join(String(seq).padStart(3, '0'));
  }

  function createSku(input: {
    categoryPath: string[];
    clearanceLines: ClearanceLine[];
    comboLines: ComboLine[];
    profile: Record<string, string>;
    ruleCode: string;
    templateCode: string;
  }) {
    const [l1Code, l2Code, l3Code] = input.categoryPath;
    const l1 = db.value.skuCategories.find(
      (item) => item.code === l1Code && item.level === 1,
    );
    const l2 = db.value.skuCategories.find(
      (item) => item.code === l2Code && item.level === 2,
    );
    const l3 = db.value.skuCategories.find(
      (item) => item.code === l3Code && item.level === 3,
    );
    if (!l1 || !l2 || !l3) {
      return fail('请选择到三级类型');
    }
    if (!l1.childCodes.includes(l2.code) || !l2.childCodes.includes(l3.code)) {
      return fail('类型关系不存在');
    }
    if (l1.code === 'RD') {
      return fail('产研类请到 SKU 列表编辑');
    }
    const rule = db.value.codeRules.find(
      (item) => item.code === input.ruleCode && item.source === 'non_rd',
    );
    if (!rule) {
      return fail('请选择非产研编码规则');
    }
    const template = db.value.fieldTemplates.find(
      (item) => item.code === input.templateCode,
    );
    const version = template?.versions.find(
      (item) => item.version === template.currentVersion,
    );
    if (!template || !version) {
      return fail('请选择已发布的字段模版');
    }
    const name = input.profile.skuNameCn?.trim() ?? '';
    const nameEn = input.profile.skuNameEn?.trim() ?? '';
    if (!name || !nameEn) {
      return fail('请填写 SKU 中文名称和英文名称');
    }
    const seqKey = `RULE_${rule.code}`;
    const current = db.value.seq[seqKey] ?? 1;
    db.value.seq[seqKey] = current + 1;
    const code = applyRule(rule.pattern, l3.code, current);
    const checked = poolCheck(code);
    if (!checked.ok) {
      return checked;
    }
    const profile: Record<string, string> = {
      ...input.profile,
      skuCode: code,
      skuNameCn: name,
      skuNameEn: nameEn,
    };
    const brand =
      db.value.brands.find(
        (item) => item.code === profile.brand || item.name === profile.brand,
      ) ?? db.value.brands[0];
    const category =
      db.value.categories.find(
        (item) =>
          item.code === profile.category || item.name === profile.category,
      ) ?? db.value.categories[0];
    let spuCode = (profile.spuCode || '').trim().toUpperCase();
    let createdSpu = '';
    if (!spuCode || !db.value.spus.some((item) => item.code === spuCode)) {
      if (!spuCode) {
        spuCode = `SPU-${code}`;
      }
      const spuHit = poolCheck(spuCode);
      if (!spuHit.ok && !db.value.spus.some((item) => item.code === spuCode)) {
        return spuHit;
      }
      if (!db.value.spus.some((item) => item.code === spuCode)) {
        createdSpu = spuCode;
        const now = nowIso();
        db.value.spus.unshift({
          authoritative: false,
          brandCode: brand?.code ?? '',
          categoryCode: category?.code ?? '',
          code: spuCode,
          createdAt: now,
          governance: 'approving',
          name: profile.modelName?.trim() || name,
          source: 'center',
          track: 'non_rd',
          updatedAt: now,
          version: 0,
        });
      }
    }
    profile.spuCode = spuCode;
    const nonsale = l2.code === 'NSALE' || l2.name === '不可销售';
    const keptSnapshot = omitNonSaleFields(version.snapshot, nonsale);
    const lifecycle =
      STATUS_TO_LIFECYCLE[
        profile.skuStatus as keyof typeof STATUS_TO_LIFECYCLE
      ] ?? 'pending_shelf';
    const now = nowIso();
    db.value.productSkus.unshift({
      authoritative: false,
      categoryPath: [l1.code, l2.code, l3.code],
      certRefs: [],
      channelHint: profile.exclusiveChannel || profile.salesRegion || '',
      clearanceLines: input.clearanceLines.map((item) => ({ ...item })),
      code,
      codeRuleCode: rule.code,
      colorCode: '',
      comboLines: input.comboLines
        .filter((item) => item.skuCode.trim())
        .map((item) => ({ ...item })),
      createdAt: now,
      derivedFrom: '',
      fieldSnapshot: keptSnapshot.map((item) => ({
        ...item,
        options: item.options ? [...item.options] : undefined,
      })),
      governance: 'approving',
      gtin: profile.ean13?.trim() ?? '',
      hsCode: profile.hsExport?.trim() ?? '',
      lifecycle,
      name,
      plmCode: '',
      plmStatus: '',
      profile,
      sizeCode: '',
      skuTypeCode: l3.code,
      source: 'center',
      spec: profile.modelName?.trim() || profile.sellingPoint?.trim() || '',
      spuCode,
      templateCode: template.code,
      templateVersion: version.version,
      track: 'non_rd',
      updatedAt: now,
      version: 0,
    });
    const flow = db.value.flows.find((item) => item.code === 'NON_RD_CREATE');
    const order = makeOrder(
      'create_non_rd',
      `SKU创建 · ${name}`,
      `${l1.name}/${l2.name}/${l3.name} ${code}`,
      code,
      {
        skuCode: code,
        skuTypeCode: l3.code,
        spuCode: createdSpu,
      },
      flow?.nodes ?? [],
    );
    audit(
      '提交建码',
      'productSku',
      code,
      `${template.name} v${version.version}`,
    );
    return ok(`已提交 ${order.id}，编码 ${code}`, order.id);
  }

  function submitSkuProfile(
    code: string,
    profile: Record<string, string>,
    clearanceLines: ClearanceLine[],
    comboLines: ComboLine[],
  ) {
    const sku = db.value.productSkus.find(
      (item) => item.code === code && item.governance !== 'rejected',
    );
    if (!sku) {
      return fail('SKU 不存在');
    }
    const before = JSON.stringify({
      clearance: sku.clearanceLines ?? [],
      combo: sku.comboLines ?? [],
      profile: sku.profile ?? {},
    });
    const after = JSON.stringify({
      clearance: clearanceLines,
      combo: comboLines,
      profile,
    });
    if (before === after) {
      return fail('没有修改');
    }
    const patch: Record<string, string> = {};
    if (profile.skuNameCn && profile.skuNameCn !== sku.name) {
      patch.name = profile.skuNameCn;
    }
    if ((profile.modelName || '') !== sku.spec && profile.modelName) {
      patch.spec = profile.modelName;
    }
    if ((profile.ean13 || '') !== sku.gtin) {
      patch.gtin = profile.ean13 || '';
    }
    if ((profile.hsExport || '') !== sku.hsCode) {
      patch.hsCode = profile.hsExport || '';
    }
    const channel = profile.exclusiveChannel || profile.salesRegion || '';
    if (channel !== sku.channelHint) {
      patch.channelHint = channel;
    }
    const entries = Object.entries(patch);
    const domains = [
      ...new Set(
        entries
          .map(([key]) => FIELD_DOMAIN[key])
          .filter((item) => isDomain(item)),
      ),
    ];
    const signers = domains.filter((item) => item !== 'mdm');
    const nodes: FlowNodeTemplate[] = signers.map((domain) => ({
      actorId: defaultActorId(domain),
      assignMode: 'role' as const,
      domain,
      group: 1,
      mode: 'countersign' as const,
      roleName: DOMAIN_LABEL[domain],
    }));
    nodes.push({
      actorId: defaultActorId('mdm'),
      assignMode: 'role',
      domain: 'mdm',
      group: signers.length > 0 ? 2 : 1,
      mode: 'approve',
      roleName: '主数据运营',
    });
    const order = makeOrder(
      'master_change',
      `SKU资料 · ${sku.code}`,
      `${sku.name}`,
      sku.code,
      {
        clearanceLines,
        comboLines,
        patch,
        profile,
        skuCode: sku.code,
        targetCode: sku.code,
        targetType: 'productSku',
      },
      nodes,
    );
    return ok(`已提交 ${order.id}`, order.id);
  }

  function saveProductType(input: ProductType, isNew: boolean) {
    const name = input.name.trim();
    const shortCode = input.shortCode.trim().toUpperCase();
    if (!name || !shortCode) {
      return fail('请填写类型名称和简码');
    }
    if (input.parentCode) {
      const parent = db.value.productTypes.find(
        (item) => item.code === input.parentCode,
      );
      if (!parent) {
        return fail('上级类型不存在');
      }
    }
    const shortUsed = db.value.productTypes.some(
      (item) => item.shortCode === shortCode && item.code !== input.code,
    );
    if (shortUsed) {
      return fail('简码已存在');
    }
    if (isNew) {
      if (db.value.productTypes.some((item) => item.code === shortCode)) {
        return fail('简码已存在');
      }
      db.value.productTypes.push({
        code: shortCode,
        creatable: input.creatable,
        createdAt: nowIso(),
        name,
        panes: [...input.panes],
        parentCode: input.parentCode,
        shortCode,
      });
      audit('新增产品类型', 'productType', shortCode, name);
      return ok('已添加类型');
    }
    const row = db.value.productTypes.find((item) => item.code === input.code);
    if (!row) {
      return fail('类型不存在');
    }
    if (input.parentCode === row.code) {
      return fail('不能把自己设为上级');
    }
    row.name = name;
    row.shortCode = shortCode;
    row.parentCode = input.parentCode;
    row.creatable = input.creatable;
    row.panes = [...input.panes];
    audit('修改产品类型', 'productType', row.code, name);
    return ok('已保存类型');
  }

  function removeProductType(code: string) {
    if (db.value.productTypes.some((item) => item.parentCode === code)) {
      return fail('请先删除下级类型');
    }
    if (db.value.productSkus.some((item) => item.skuTypeCode === code)) {
      return fail('已有 SKU 使用该类型');
    }
    const index = db.value.productTypes.findIndex((item) => item.code === code);
    if (index === -1) {
      return fail('类型不存在');
    }
    db.value.productTypes.splice(index, 1);
    audit('删除产品类型', 'productType', code, '删除');
    return ok('已删除');
  }

  function clonePicks(picks: TemplatePick[]) {
    return picks.map((item) => ({
      elementCodes: [...item.elementCodes],
      projectCode: item.projectCode,
    }));
  }

  function samePicks(left: TemplatePick[], right: TemplatePick[]) {
    const norm = (picks: TemplatePick[]) =>
      [...picks]
        .map((item) => ({
          elementCodes: [...item.elementCodes].toSorted(),
          projectCode: item.projectCode,
        }))
        .toSorted((a, b) => a.projectCode.localeCompare(b.projectCode));
    return JSON.stringify(norm(left)) === JSON.stringify(norm(right));
  }

  function saveCategory(input: {
    childCodes: string[];
    code: string;
    isNew: boolean;
    level: 1 | 2 | 3;
    name: string;
    parentCodes: string[];
  }) {
    const name = input.name.trim();
    const code = input.code.trim().toUpperCase();
    if (!name || !code) {
      return fail('请填写类型名称和编码');
    }
    const rows = db.value.skuCategories;
    if (input.isNew && rows.some((item) => item.code === code)) {
      return fail('编码已存在');
    }
    const childLevel = (input.level + 1) as 2 | 3;
    const childCodes =
      input.level === 3
        ? []
        : [...new Set(input.childCodes)].filter((item) =>
            rows.some((row) => row.code === item && row.level === childLevel),
          );
    const parentLevel = (input.level - 1) as 1 | 2;
    const parentCodes =
      input.level === 1
        ? []
        : [...new Set(input.parentCodes)].filter((item) =>
            rows.some((row) => row.code === item && row.level === parentLevel),
          );
    if (input.isNew) {
      rows.push({
        childCodes,
        code,
        createdAt: nowIso(),
        level: input.level,
        name,
      });
    } else {
      const row = rows.find((item) => item.code === code);
      if (!row) {
        return fail('类型不存在');
      }
      row.name = name;
      row.childCodes = childCodes;
    }
    if (input.level > 1) {
      for (const parent of rows.filter((item) => item.level === parentLevel)) {
        const linked = parent.childCodes.includes(code);
        const should = parentCodes.includes(parent.code);
        if (should && !linked) {
          parent.childCodes.push(code);
        }
        if (!should && linked) {
          parent.childCodes = parent.childCodes.filter((item) => item !== code);
        }
      }
    }
    audit(input.isNew ? '新增类型' : '修改类型', 'skuCategory', code, name);
    return ok(input.isNew ? '已添加类型' : '已保存类型');
  }

  function removeCategory(code: string) {
    const row = db.value.skuCategories.find((item) => item.code === code);
    if (!row) {
      return fail('类型不存在');
    }
    if (db.value.skuCategories.some((item) => item.childCodes.includes(code))) {
      return fail('请先取消上级关联');
    }
    if (
      db.value.productSkus.some((item) => item.categoryPath?.includes(code))
    ) {
      return fail('已有 SKU 使用该类型');
    }
    db.value.skuCategories = db.value.skuCategories.filter(
      (item) => item.code !== code,
    );
    audit('删除类型', 'skuCategory', code, row.name);
    return ok('已删除');
  }

  function saveProductClass(input: {
    code: string;
    isNew: boolean;
    name: string;
    parentCode: string;
    status: ProductClass['status'];
    tag: string;
  }) {
    const name = input.name.trim();
    const tag = input.tag.trim();
    if (!name) {
      return fail('请填写分类名称');
    }
    let parentCode = input.parentCode;
    let level = 1;
    if (parentCode) {
      const parent = db.value.productClasses.find(
        (item) => item.code === parentCode,
      );
      if (!parent || parent.source !== 'non_rd') {
        return fail('请选择非产研上级分类');
      }
      level = parent.level + 1;
    } else {
      parentCode = '';
    }
    const duplicated = db.value.productClasses.some(
      (item) =>
        item.name === name &&
        item.parentCode === parentCode &&
        item.code !== input.code,
    );
    if (duplicated) {
      return fail('同级下分类名称已存在');
    }
    if (input.isNew) {
      const current = db.value.seq.CLS ?? 1;
      db.value.seq.CLS = current + 1;
      const code = `NCLS-${String(current).padStart(3, '0')}`;
      db.value.productClasses.push({
        code,
        createdAt: nowIso(),
        level,
        name,
        parentCode,
        source: 'non_rd',
        status: input.status,
        tag,
      });
      audit('新增分类', 'productClass', code, name);
      return ok('已添加', code);
    }
    const row = db.value.productClasses.find(
      (item) => item.code === input.code,
    );
    if (!row) {
      return fail('分类不存在');
    }
    if (row.source === 'rd') {
      return fail('产研分类只可查询');
    }
    if (
      row.parentCode !== parentCode &&
      db.value.productClasses.some((item) => item.parentCode === row.code)
    ) {
      return fail('请先调整下级后再移动该分类');
    }
    row.name = name;
    row.parentCode = parentCode;
    row.level = level;
    row.status = input.status;
    row.tag = tag;
    audit('修改分类', 'productClass', row.code, name);
    return ok('已保存');
  }

  function removeProductClass(code: string) {
    const row = db.value.productClasses.find((item) => item.code === code);
    if (!row) {
      return fail('分类不存在');
    }
    if (row.source === 'rd') {
      return fail('产研分类不能删除');
    }
    if (db.value.productClasses.some((item) => item.parentCode === code)) {
      return fail('请先删除下级分类');
    }
    db.value.productClasses = db.value.productClasses.filter(
      (item) => item.code !== code,
    );
    audit('删除分类', 'productClass', code, row.name);
    return ok('已删除');
  }

  function saveFieldDef(input: {
    code: string;
    elementCodes: string[];
    isNew: boolean;
    kind: 'element' | 'project';
    name: string;
  }) {
    const name = input.name.trim();
    if (!name) {
      return fail('请填写字段要素');
    }
    const duplicated = db.value.fieldDefs.some(
      (item) => item.name === name && item.code !== input.code,
    );
    if (duplicated) {
      return fail('字段要素不能重复');
    }
    const elementCodes =
      input.kind === 'project'
        ? [...new Set(input.elementCodes)].filter((code) =>
            db.value.fieldDefs.some(
              (item) => item.code === code && item.kind === 'element',
            ),
          )
        : [];
    if (input.isNew) {
      const prefix = input.kind === 'project' ? 'FP' : 'FE';
      const current = db.value.seq[prefix] ?? 1;
      db.value.seq[prefix] = current + 1;
      const code = `${prefix}-${String(current).padStart(3, '0')}`;
      db.value.fieldDefs.push({
        code,
        createdAt: nowIso(),
        elementCodes,
        input: 'text',
        kind: input.kind,
        name,
      });
      audit('新增字段', 'fieldDef', code, name);
      return ok('已添加', code);
    }
    const row = db.value.fieldDefs.find((item) => item.code === input.code);
    if (!row) {
      return fail('字段不存在');
    }
    if (row.kind !== input.kind && row.kind === 'project') {
      row.elementCodes = [];
    }
    row.name = name;
    row.kind = input.kind;
    row.elementCodes = elementCodes;
    audit('修改字段', 'fieldDef', row.code, name);
    return ok('已保存');
  }

  function removeFieldDef(code: string) {
    const row = db.value.fieldDefs.find((item) => item.code === code);
    if (!row) {
      return fail('字段不存在');
    }
    if (row.kind === 'element') {
      for (const project of db.value.fieldDefs) {
        project.elementCodes = project.elementCodes.filter(
          (item) => item !== code,
        );
      }
      for (const template of db.value.fieldTemplates) {
        for (const pick of template.draft) {
          pick.elementCodes = pick.elementCodes.filter((item) => item !== code);
        }
      }
    } else {
      for (const template of db.value.fieldTemplates) {
        template.draft = template.draft.filter(
          (item) => item.projectCode !== code,
        );
      }
    }
    db.value.fieldDefs = db.value.fieldDefs.filter(
      (item) => !(item.code === code && item.kind === row.kind),
    );
    audit('删除字段', 'fieldDef', code, row.name);
    return ok('已删除');
  }

  function saveFieldTemplate(input: {
    code: string;
    draft: TemplatePick[];
    isNew: boolean;
    name: string;
  }) {
    const name = input.name.trim();
    const code = input.code.trim().toUpperCase();
    if (!name || !code) {
      return fail('请填写模版名称和编号');
    }
    const draft = input.draft
      .filter((item) =>
        db.value.fieldDefs.some(
          (field) =>
            field.code === item.projectCode && field.kind === 'project',
        ),
      )
      .map((item) => ({
        elementCodes: [...new Set(item.elementCodes)].filter((element) =>
          db.value.fieldDefs.some(
            (field) => field.code === element && field.kind === 'element',
          ),
        ),
        projectCode: item.projectCode,
      }));
    if (input.isNew) {
      if (db.value.fieldTemplates.some((item) => item.code === code)) {
        return fail('模版编号已存在');
      }
      db.value.fieldTemplates.push({
        code,
        createdAt: nowIso(),
        currentVersion: 0,
        draft,
        name,
        versions: [],
      });
      audit('新增字段模版', 'fieldTemplate', code, name);
      return ok('已创建模版', code);
    }
    const row = db.value.fieldTemplates.find((item) => item.code === code);
    if (!row) {
      return fail('模版不存在');
    }
    row.name = name;
    row.draft = draft;
    audit('保存字段模版', 'fieldTemplate', code, name);
    return ok('已保存');
  }

  function raiseTemplate(code: string) {
    const row = db.value.fieldTemplates.find((item) => item.code === code);
    if (!row) {
      return fail('模版不存在');
    }
    const current = row.versions.find(
      (item) => item.version === row.currentVersion,
    );
    if (current && samePicks(current.picks, row.draft)) {
      const higher = row.versions.find(
        (item) => item.version === row.currentVersion + 1,
      );
      if (!higher) {
        return fail('已经是最新版本');
      }
      row.currentVersion = higher.version;
      row.draft = clonePicks(higher.picks);
      return ok(`已升到版本 ${higher.version}`);
    }
    if (row.draft.length === 0) {
      return fail('请先选择字段项目');
    }
    const version =
      Math.max(0, ...row.versions.map((item) => item.version)) + 1;
    row.versions.push({
      createdAt: nowIso(),
      note: '',
      picks: clonePicks(row.draft),
      snapshot: snapshotOf(row.draft, db.value.fieldDefs),
      version,
    });
    row.currentVersion = version;
    audit('升版本', 'fieldTemplate', code, `v${version}`);
    return ok(`已发布版本 ${version}`);
  }

  function lowerTemplate(code: string) {
    const row = db.value.fieldTemplates.find((item) => item.code === code);
    if (!row) {
      return fail('模版不存在');
    }
    const previous = row.versions.find(
      (item) => item.version === row.currentVersion - 1,
    );
    if (!previous) {
      return fail('已经是最早版本');
    }
    row.currentVersion = previous.version;
    row.draft = clonePicks(previous.picks);
    audit('降版本', 'fieldTemplate', code, `v${previous.version}`);
    return ok(`已降到版本 ${previous.version}`);
  }

  function saveCodeRule(input: {
    code: string;
    example: string;
    isNew: boolean;
    name: string;
    pattern: string;
    remark: string;
  }) {
    const name = input.name.trim();
    const code = input.code.trim().toUpperCase();
    const pattern = input.pattern.trim();
    if (!name || !code || !pattern) {
      return fail('请填写名称、编号和规则');
    }
    if (input.isNew) {
      if (db.value.codeRules.some((item) => item.code === code)) {
        return fail('编号已存在');
      }
      db.value.codeRules.push({
        code,
        example: input.example.trim(),
        name,
        pattern,
        remark: input.remark.trim(),
        source: 'non_rd',
      });
      audit('新增编码规则', 'codeRule', code, name);
      return ok('已添加');
    }
    const row = db.value.codeRules.find((item) => item.code === code);
    if (!row) {
      return fail('规则不存在');
    }
    if (row.source === 'rd') {
      return fail('产研规则只可查询');
    }
    row.name = name;
    row.pattern = pattern;
    row.example = input.example.trim();
    row.remark = input.remark.trim();
    audit('修改编码规则', 'codeRule', code, name);
    return ok('已保存');
  }

  function removeCodeRule(code: string) {
    const row = db.value.codeRules.find((item) => item.code === code);
    if (!row) {
      return fail('规则不存在');
    }
    if (row.source === 'rd') {
      return fail('产研规则只可查询');
    }
    db.value.codeRules = db.value.codeRules.filter(
      (item) => item.code !== code,
    );
    audit('删除编码规则', 'codeRule', code, row.name);
    return ok('已删除');
  }

  function createSupply(input: {
    boxSpec: string;
    productSkuCode: string;
    quote: number;
    supplierCode: string;
    supplierName: string;
    uom: string;
  }) {
    const sku = db.value.productSkus.find(
      (item) => item.code === input.productSkuCode && item.authoritative,
    );
    if (!sku) {
      return fail('请先选择已生效的产品 SKU');
    }
    if (
      !input.supplierName.trim() ||
      !input.boxSpec.trim() ||
      !(Number(input.quote) > 0) ||
      !input.uom
    ) {
      return fail('供应商、箱规、报价、计量单位都要填写');
    }
    const code = `${sku.code}-${input.supplierCode.trim().toUpperCase()}`;
    const checked = poolCheck(code);
    if (!checked.ok) {
      return checked;
    }
    const now = nowIso();
    db.value.supplySkus.unshift({
      authoritative: false,
      bizStatus: '待确认',
      boxSpec: input.boxSpec.trim(),
      code,
      createdAt: now,
      governance: 'approving',
      inheritedFrom: '',
      productSkuCode: sku.code,
      quote: Number(input.quote),
      supplierCode: input.supplierCode.trim().toUpperCase(),
      supplierName: input.supplierName.trim(),
      uom: input.uom,
      updatedAt: now,
      version: 0,
    });
    const flow = db.value.flows.find((item) => item.code === 'SUPPLY_CREATE');
    const order = makeOrder(
      'supply_create',
      `新增供货 · ${input.supplierName.trim()}`,
      `${sku.code} 新增供应商，箱规与报价独立，不与既有供应商共享`,
      code,
      { skuCode: sku.code, supplyCodes: [code] },
      flow?.nodes ?? [],
    );
    return ok(`已提交 ${order.id}`, order.id);
  }

  function bindMsku(input: {
    bizStatus: string;
    code: string;
    productSkuCode: string;
    shop: string;
    site: string;
    supplySkuCode?: string;
  }) {
    const sku = db.value.productSkus.find(
      (item) => item.code === input.productSkuCode && item.authoritative,
    );
    if (!sku) {
      return fail('请选择已生效的产品 SKU');
    }
    const supply = input.supplySkuCode
      ? db.value.supplySkus.find(
          (item) => item.code === input.supplySkuCode && item.authoritative,
        )
      : undefined;
    if (
      input.supplySkuCode &&
      (!supply || supply.productSkuCode !== sku.code)
    ) {
      return fail('供应链 SKU 须属于该产品 SKU');
    }
    const code = input.code.trim().toUpperCase();
    const checked = poolCheck(code);
    if (!checked.ok) {
      return checked;
    }
    if (!input.shop.trim() || !input.site.trim()) {
      return fail('店铺和站点必填，MSKU 在店铺 + 站点内唯一');
    }
    const now = nowIso();
    const msku: Msku = {
      authoritative: false,
      bizStatus: input.bizStatus || '未上架',
      code,
      createdAt: now,
      governance: 'approving',
      listingStatus: '由电商中台维护',
      productSkuCode: sku.code,
      shop: input.shop.trim(),
      site: input.site.trim().toUpperCase(),
      supplySkuCode: supply?.code ?? '',
      updatedAt: now,
      version: 0,
    };
    db.value.mskus.unshift(msku);
    const flow = db.value.flows.find((item) => item.code === 'MSKU_BIND');
    const order = makeOrder(
      'msku_bind',
      `MSKU 关联 · ${code}`,
      `销售域：MSKU 唯一绑定产品 SKU ${sku.code}。映射规则归属渠道中台。`,
      code,
      { mskuCodes: [code], skuCode: sku.code },
      flow?.nodes ?? [],
    );
    return ok(`已提交 ${order.id}`, order.id);
  }

  function requestAlias(input: {
    aliasCode: string;
    aliasType: AliasType;
    masterCode: string;
  }) {
    const aliasCode = input.aliasCode.trim();
    if (!aliasCode) {
      return fail('请填写别名');
    }
    const checked = poolCheck(aliasCode);
    if (!checked.ok) {
      return fail(checked.message);
    }
    const master = [
      ...db.value.productSkus,
      ...db.value.spus,
      ...db.value.supplySkus,
    ].find(
      (item) =>
        item.code.toUpperCase() === input.masterCode.toUpperCase() &&
        item.governance !== 'rejected',
    );
    if (!master) {
      return fail('主码不存在');
    }
    let masterType: AliasRecord['masterType'] = 'supplySku';
    if (db.value.productSkus.some((item) => item.code === master.code)) {
      masterType = 'productSku';
    } else if (db.value.spus.some((item) => item.code === master.code)) {
      masterType = 'spu';
    }
    const alias: AliasRecord = {
      aliasCode,
      aliasType: input.aliasType,
      createdAt: nowIso(),
      masterCode: master.code,
      masterType,
    };
    const order = makeOrder(
      'alias_bind',
      `别名映射 · ${aliasCode}`,
      `${aliasCode} 只作为别名反解到 ${master.code}，不写入主码字段`,
      master.code,
      { alias },
      [{ domain: 'mdm', group: 1, mode: 'approve', roleName: '主数据运营' }],
    );
    return ok(`已提交 ${order.id}`, order.id);
  }

  function requestRelation(input: {
    comboSkuCode?: string;
    kind: 'combo' | 'package' | 'substitute';
    level?: string;
    partSkuCode?: string;
    productSkuCode: string;
    qty?: number;
    reason?: string;
    spec?: string;
    substituteCode?: string;
  }) {
    const sku = db.value.productSkus.find(
      (item) =>
        item.code === input.productSkuCode && item.governance !== 'rejected',
    );
    if (!sku) {
      return fail('产品 SKU 不存在');
    }
    const payload: ChangePayload = {
      relationKind: input.kind,
      skuCode: sku.code,
    };
    if (input.kind === 'package') {
      payload.packageRel = {
        id: nextId('PK'),
        inheritedFrom: '',
        level: input.level?.trim() || '销售包装',
        productSkuCode: sku.code,
        spec: input.spec?.trim() || '',
      };
    }
    if (input.kind === 'substitute') {
      if (!input.substituteCode) {
        return fail('请选择替代 SKU');
      }
      payload.substitute = {
        id: nextId('REL'),
        productSkuCode: sku.code,
        reason: input.reason?.trim() || '',
        substituteCode: input.substituteCode,
      };
    }
    if (input.kind === 'combo') {
      if (!input.partSkuCode) {
        return fail('请选择组件 SKU');
      }
      payload.combo = {
        comboSkuCode: input.comboSkuCode?.trim() || sku.code,
        id: nextId('REL'),
        partSkuCode: input.partSkuCode,
        qty: Number(input.qty) || 1,
      };
    }
    const nodes: FlowNodeTemplate[] =
      input.kind === 'package'
        ? [
            { domain: 'supply', group: 1, mode: 'approve', roleName: '供应链' },
            {
              domain: 'mdm',
              group: 2,
              mode: 'approve',
              roleName: '主数据运营',
            },
          ]
        : [
            { domain: 'rd', group: 1, mode: 'approve', roleName: '产研' },
            {
              domain: 'mdm',
              group: 2,
              mode: 'approve',
              roleName: '主数据运营',
            },
          ];
    const order = makeOrder(
      'relation',
      `关系变更 · ${sku.code}`,
      '关系层用关联表承载，审批通过后写入',
      sku.code,
      payload,
      nodes,
    );
    return ok(`已提交 ${order.id}`, order.id);
  }

  function createCenterLifecycle(input: {
    allowPurchase: boolean;
    allowSale: boolean;
    name: string;
    no: number;
    rule: string;
    statusCode: string;
  }) {
    const name = input.name.trim();
    const statusCode = input.statusCode.trim().toUpperCase();
    if (!statusCode) {
      return fail('请填写状态编码');
    }
    if (!name) {
      return fail('请填写状态名称');
    }
    if (db.value.centerLifecycles.some((item) => item.name === name)) {
      return fail('状态名称已存在');
    }
    if (
      db.value.centerLifecycles.some(
        (item) => item.statusCode.toUpperCase() === statusCode,
      )
    ) {
      return fail('状态编码已存在');
    }
    if (!Number.isInteger(input.no) || input.no < 0) {
      return fail('编号须为不小于 0 的整数');
    }
    if (db.value.centerLifecycles.some((item) => item.no === input.no)) {
      return fail('编号已占用');
    }
    const code = `LC-${String(input.no).padStart(2, '0')}`;
    if (db.value.centerLifecycles.some((item) => item.code === code)) {
      return fail('编码已占用');
    }
    db.value.centerLifecycles.push({
      allowBulk: false,
      allowPurchase: input.allowPurchase,
      allowReplenish: input.allowPurchase,
      allowSale: input.allowSale,
      builtin: false,
      code,
      name,
      no: input.no,
      rule: input.rule.trim(),
      statusCode,
    });
    audit('创建', 'lifecycle', code, `新建商品中心状态 ${statusCode} ${name}`);
    return ok(`已创建 ${statusCode}`);
  }

  function updateCenterLifecycle(
    code: string,
    input: {
      allowPurchase: boolean;
      allowSale: boolean;
      name: string;
      rule: string;
      statusCode: string;
    },
  ) {
    const row = db.value.centerLifecycles.find((item) => item.code === code);
    if (!row) {
      return fail('状态不存在');
    }
    if (row.builtin) {
      return fail('基础生命周期编号已锁定');
    }
    const name = input.name.trim();
    const statusCode = input.statusCode.trim().toUpperCase();
    if (!statusCode) {
      return fail('请填写状态编码');
    }
    if (!name) {
      return fail('请填写状态名称');
    }
    if (
      db.value.centerLifecycles.some(
        (item) => item.code !== code && item.name === name,
      )
    ) {
      return fail('状态名称已存在');
    }
    if (
      db.value.centerLifecycles.some(
        (item) =>
          item.code !== code && item.statusCode.toUpperCase() === statusCode,
      )
    ) {
      return fail('状态编码已存在');
    }
    row.name = name;
    row.statusCode = statusCode;
    row.allowSale = input.allowSale;
    row.allowPurchase = input.allowPurchase;
    row.allowReplenish = input.allowPurchase;
    row.rule = input.rule.trim();
    audit('变更', 'lifecycle', code, `更新 ${statusCode} ${name}`);
    return ok(`已更新 ${statusCode}`);
  }

  function setCenterGate(
    code: string,
    gate: 'purchase' | 'sale',
    allow: boolean,
  ) {
    const row = db.value.centerLifecycles.find((item) => item.code === code);
    if (!row) {
      return fail('状态不存在');
    }
    if (gate === 'sale') {
      row.allowSale = allow;
    } else {
      row.allowPurchase = allow;
      row.allowReplenish = allow;
    }
    return ok('已更新');
  }

  function linkSystemStatuses(
    system: LifeSystem,
    centerCode: string,
    ids: string[],
  ) {
    if (!db.value.centerLifecycles.some((item) => item.code === centerCode)) {
      return fail('商品中心状态不存在');
    }
    const chosen = new Set(ids);
    for (const item of db.value.domainLifeStatuses) {
      if (item.system !== system) {
        continue;
      }
      if (chosen.has(item.id)) {
        item.centerCode = centerCode;
      } else if (item.centerCode === centerCode) {
        item.centerCode = '';
      }
    }
    return ok('已更新关联');
  }

  function removeCenterLifecycle(code: string) {
    const row = db.value.centerLifecycles.find((item) => item.code === code);
    if (!row) {
      return fail('状态不存在');
    }
    if (row.builtin) {
      return fail('基础生命周期编号已锁定，不能删除');
    }
    const used = db.value.domainLifeStatuses.some(
      (item) => item.centerCode === code,
    );
    if (used) {
      return fail('仍有域状态映射到该状态，请先解除映射');
    }
    db.value.centerLifecycles = db.value.centerLifecycles.filter(
      (item) => item.code !== code,
    );
    audit('删除', 'lifecycle', code, `删除商品中心生命周期 ${row.name}`);
    return ok(`已删除 ${row.name}`);
  }

  function syncDomainLife(system: LifeSystem) {
    const catalog = LIFE_CATALOG[system];
    let added = 0;
    const now = nowIso();
    for (const item of catalog) {
      const hit = db.value.domainLifeStatuses.find(
        (row) => row.system === system && row.code === item.code,
      );
      if (hit) {
        hit.name = item.name;
        hit.origin = 'sync';
        hit.syncedAt = now;
        if (!hit.remark) {
          hit.remark = item.remark;
        }
        continue;
      }
      db.value.domainLifeStatuses.push({
        centerCode: item.centerCode,
        code: item.code,
        id: `${system}:${item.code}`,
        name: item.name,
        origin: 'sync',
        remark: item.remark,
        syncedAt: now,
        system,
      });
      added += 1;
    }
    audit(
      '同步',
      'lifecycle',
      system,
      `同步 ${catalog.length} 条，新增 ${added} 条`,
    );
    return ok(`已同步 ${catalog.length} 条，新增 ${added} 条。已有映射保留`);
  }

  function addDomainLife(input: {
    centerCode?: string;
    code: string;
    name: string;
    remark: string;
    system: LifeSystem;
  }) {
    const code = input.code.trim();
    const name = input.name.trim();
    if (!code || !name) {
      return fail('请填写状态编码和名称');
    }
    const centerCode = input.centerCode ?? '';
    if (
      centerCode &&
      !db.value.centerLifecycles.some((item) => item.code === centerCode)
    ) {
      return fail('商品中心状态不存在');
    }
    if (
      db.value.domainLifeStatuses.some(
        (item) => item.system === input.system && item.code === code,
      )
    ) {
      return fail('该系统下状态编码已存在');
    }
    db.value.domainLifeStatuses.push({
      centerCode,
      code,
      id: `${input.system}:${code}`,
      name,
      origin: 'manual',
      remark: input.remark.trim(),
      syncedAt: '',
      system: input.system,
    });
    const center = db.value.centerLifecycles.find(
      (item) => item.code === centerCode,
    );
    audit(
      '创建',
      'lifecycle',
      code,
      center
        ? `新增本域状态 ${name}，对应商品中心 ${center.name}(${center.no})`
        : `新增 ${name}`,
    );
    return ok(
      center
        ? `已新增 ${name}，对应 ${center.name}(${center.no})`
        : `已新增 ${name}`,
    );
  }

  function removeDomainLife(id: string) {
    const row = db.value.domainLifeStatuses.find((item) => item.id === id);
    if (!row) {
      return fail('状态不存在');
    }
    if (row.origin === 'sync') {
      return fail('同步来的状态请保留，取消映射即可');
    }
    db.value.domainLifeStatuses = db.value.domainLifeStatuses.filter(
      (item) => item.id !== id,
    );
    return ok(`已删除 ${row.name}`);
  }

  function mapDomainLife(id: string, centerCode: string) {
    const row = db.value.domainLifeStatuses.find((item) => item.id === id);
    if (!row) {
      return fail('状态不存在');
    }
    const center = db.value.centerLifecycles.find(
      (item) => item.code === centerCode,
    );
    if (centerCode && !center) {
      return fail('请选择商品中心生命周期');
    }
    row.centerCode = centerCode;
    audit(
      '映射',
      'lifecycle',
      row.code,
      center
        ? `${row.name} → ${center.name}(${center.no})`
        : `${row.name} 取消映射`,
    );
    return ok(
      center
        ? `已映射到 ${center.name}(${center.no})，下游按该状态卡控`
        : '已取消映射，该状态不更新下游',
    );
  }

  function requestLifecycle(code: string, lifecycle: Lifecycle) {
    const sku = db.value.productSkus.find((item) => item.code === code);
    if (!sku || !sku.authoritative) {
      return fail('只能对已生效主档申请状态变更');
    }
    if (sku.track === 'rd') {
      return fail('产研物料的生命周期只由 PLM 状态映射，不能手工申请改写');
    }
    const flow = db.value.flows.find(
      (item) => item.code === 'NON_RD_LIFECYCLE',
    );
    const order = makeOrder(
      'lifecycle_non_rd',
      `状态变更 · ${sku.name}`,
      `非产研物料申请将生命周期改为目标状态`,
      sku.code,
      { patch: { lifecycle }, targetCode: sku.code, targetType: 'productSku' },
      flow?.nodes ?? [],
    );
    return ok(`已提交 ${order.id}`, order.id);
  }

  function requestMasterChange(
    targetType: string,
    targetCode: string,
    patch: Record<string, string>,
  ) {
    const entries = Object.entries(patch).filter(([, value]) => value !== '');
    if (entries.length === 0) {
      return fail('请填写要变更的字段');
    }
    if (entries.some(([key]) => key === 'lifecycle')) {
      return fail('生命周期不能作为普通字段直接变更');
    }
    const domains = [
      ...new Set(
        entries
          .map(([key]) => FIELD_DOMAIN[key])
          .filter((item) => isDomain(item)),
      ),
    ];
    const signers = domains.filter((item) => item !== 'mdm');
    const nodes: FlowNodeTemplate[] = signers.map((domain) => ({
      domain,
      group: 1,
      mode: 'countersign' as const,
      roleName: DOMAIN_LABEL[domain],
    }));
    nodes.push({
      domain: 'mdm',
      group: signers.length > 0 ? 2 : 1,
      mode: 'approve',
      roleName: '主数据运营',
    });
    const order = makeOrder(
      'master_change',
      `主档变更 · ${targetCode}`,
      entries.map(([key, value]) => `${key} → ${value}`).join('；'),
      targetCode,
      {
        patch: Object.fromEntries(entries),
        targetCode,
        targetType,
      },
      nodes,
    );
    return ok(`已提交 ${order.id}，审批通过后才回写主档`, order.id);
  }

  function pendingForMe(node: ApprovalNode) {
    if (node.status !== 'pending') {
      return false;
    }
    if (node.assignMode === 'person') {
      return node.actorId === actor().id;
    }
    return node.domain === actor().domain;
  }

  function currentPending(order: ChangeOrder) {
    return order.nodes.find((node) => pendingForMe(node));
  }

  function approveChange(id: string, remark: string) {
    const order = db.value.changeOrders.find((item) => item.id === id);
    if (!order || order.status !== 'approving') {
      return fail('变更单不在审批中');
    }
    const node = currentPending(order);
    if (!node) {
      return fail('当前业务身份没有待办节点');
    }
    node.status = 'approved';
    node.actorName = actor().name;
    node.remark = remark;
    node.at = nowIso();
    order.logs.unshift({
      action: node.mode === 'countersign' ? '会签通过' : '审批通过',
      actor: actorLabel(),
      at: nowIso(),
      remark,
    });
    const groupOpen = order.nodes.some(
      (item) => item.group === node.group && item.status === 'pending',
    );
    if (!groupOpen) {
      const waiting = order.nodes
        .filter((item) => item.status === 'waiting')
        .map((item) => item.group)
        .toSorted((a, b) => a - b);
      const next = waiting[0];
      if (next === undefined) {
        order.status = 'approved';
        const applied = applyOrder(order);
        order.logs.unshift({
          action: '回写主档',
          actor: '系统',
          at: nowIso(),
          remark: applied.message,
        });
        audit('审批通过', 'changeOrder', order.id, applied.message);
        return ok(applied.message, order.id);
      }
      for (const item of order.nodes) {
        if (item.group === next) {
          item.status = 'pending';
        }
      }
    }
    audit('审批节点通过', 'changeOrder', order.id, node.roleName);
    return ok('节点已通过');
  }

  function rejectChange(id: string, remark: string) {
    const order = db.value.changeOrders.find((item) => item.id === id);
    if (!order || order.status !== 'approving') {
      return fail('变更单不在审批中');
    }
    const node = currentPending(order);
    if (!node) {
      return fail('当前业务身份没有待办节点');
    }
    node.status = 'rejected';
    node.actorName = actor().name;
    node.remark = remark;
    node.at = nowIso();
    order.status = 'rejected';
    if (
      order.type === 'create_non_rd' ||
      order.type === 'intake_rd' ||
      order.type === 'derive' ||
      order.type === 'supply_create' ||
      order.type === 'msku_bind'
    ) {
      for (const code of payloadCodes(order.payload)) {
        rejectCode(code);
      }
    }
    order.logs.unshift({
      action: '驳回',
      actor: actorLabel(),
      at: nowIso(),
      remark,
    });
    audit('驳回变更', 'changeOrder', order.id, remark || '驳回');
    return ok('已驳回，主档保持原值');
  }

  function saveFlow(code: string, nodes: FlowNodeTemplate[]) {
    const flow = db.value.flows.find((item) => item.code === code);
    if (!flow) {
      return fail('审批流不存在');
    }
    if (nodes.length === 0) {
      return fail('至少保留一个审批节点');
    }
    flow.nodes = nodes.map((item) => ({
      ...item,
      group: Number(item.group) || 1,
    }));
    audit('更新审批流', 'flow', code, flow.name);
    return ok('审批流已更新。新单据按新节点执行，在途单据保持原节点');
  }

  function canHandle(order: WorkOrder, stage: 'domain' | 'fill' | 'mdm') {
    const domain = actor().domain;
    if (stage === 'mdm') {
      return domain === 'mdm';
    }
    if (domain === order.domain) {
      return true;
    }
    return order.escalateLevel >= 2 && domain === 'mdm';
  }

  function writeWorkFields(order: WorkOrder) {
    if (order.kind === 'diff_receipt') {
      return;
    }
    if (order.targetType === 'productSku') {
      const sku = db.value.productSkus.find(
        (item) => item.code === order.targetCode,
      );
      if (!sku) {
        return;
      }
      if (order.kind === 'supplement') {
        sku.profile = { ...sku.profile };
        for (const field of order.fields) {
          if (!field.value) {
            continue;
          }
          sku.profile[field.key] = field.value;
        }
        sku.updatedAt = nowIso();
        audit(
          '补充单回写',
          'productSku',
          sku.code,
          order.paneLabel || order.title,
        );
        return;
      }
      for (const field of order.fields) {
        if (!field.value) {
          continue;
        }
        if (field.key === 'certRefs') {
          sku.certRefs.push({
            name: 'QMS引用',
            qmsId: field.value,
            status: '待核验',
          });
        } else if (field.key === 'brandCode' || field.key === 'categoryCode') {
          const spu = db.value.spus.find((item) => item.code === sku.spuCode);
          if (spu) {
            Reflect.set(spu, field.key, field.value);
          }
        } else if (field.key in sku) {
          Reflect.set(sku, field.key, field.value);
        }
      }
      bumpProduct(sku, `工单 ${order.id} 回写`);
    }
    if (order.targetType === 'supplySku') {
      const supply = db.value.supplySkus.find(
        (item) => item.code === order.targetCode,
      );
      if (!supply) {
        return;
      }
      for (const field of order.fields) {
        if (!field.value) {
          continue;
        }
        if (field.key === 'quote') {
          supply.quote = Number(field.value);
        } else if (field.key in supply) {
          Reflect.set(supply, field.key, field.value);
        }
      }
      supply.updatedAt = nowIso();
      if (supply.authoritative) {
        supply.version += 1;
        distribute(supply.code, 'supplySku', supply.version);
      }
    }
  }

  function fillWorkOrder(id: string, values: Record<string, string>) {
    const order = db.value.workOrders.find((item) => item.id === id);
    if (!order) {
      return fail('工单不存在');
    }
    if (!['escalated', 'open'].includes(order.status)) {
      return fail('当前状态不能补录');
    }
    if (!canHandle(order, 'fill')) {
      return fail('请切换到责任领域身份再补录');
    }
    for (const field of order.fields) {
      if (values[field.key] !== undefined) {
        field.value = values[field.key] ?? '';
      }
    }
    order.logs.unshift({
      action: '补录',
      actor: actorLabel(),
      at: nowIso(),
      remark: '已保存补录内容',
    });
    return ok('补录已保存');
  }

  function submitWorkOrder(id: string) {
    const order = db.value.workOrders.find((item) => item.id === id);
    if (!order) {
      return fail('工单不存在');
    }
    if (!['escalated', 'open'].includes(order.status)) {
      return fail('当前状态不能提交');
    }
    if (!canHandle(order, 'fill')) {
      return fail('请切换到责任领域身份再提交');
    }
    const blank = order.fields.find(
      (item) => item.required && !item.value.trim(),
    );
    if (blank) {
      return fail(`请先补齐${blank.label}`);
    }
    order.status = 'review_domain';
    order.logs.unshift({
      action: '提交审核',
      actor: actorLabel(),
      at: nowIso(),
      remark: '进入领域审核',
    });
    return ok('已提交领域审核');
  }

  function reviewWorkOrder(id: string, pass: boolean, remark: string) {
    const order = db.value.workOrders.find((item) => item.id === id);
    if (!order) {
      return fail('工单不存在');
    }
    if (order.status === 'review_domain') {
      if (!canHandle(order, 'domain')) {
        return fail('需要领域责任人或已升级的主数据运营审核');
      }
    } else if (order.status === 'review_mdm') {
      if (!canHandle(order, 'mdm')) {
        return fail('需要主数据运营复核');
      }
    } else {
      return fail('工单不在审核环节');
    }
    if (!pass) {
      order.status = 'rejected';
      order.finishedAt = nowIso();
      order.onTime = new Date(order.finishedAt) <= new Date(order.originDueAt);
      order.logs.unshift({
        action: '驳回',
        actor: actorLabel(),
        at: nowIso(),
        remark,
      });
      return ok('工单已驳回，主档未改');
    }
    if (order.status === 'review_domain') {
      order.status = 'review_mdm';
      order.logs.unshift({
        action: '领域审核通过',
        actor: actorLabel(),
        at: nowIso(),
        remark,
      });
      return ok('已转到主数据运营复核');
    }
    writeWorkFields(order);
    order.status = 'done';
    order.finishedAt = nowIso();
    order.onTime = new Date(order.finishedAt) <= new Date(order.originDueAt);
    order.logs.unshift({
      action: '回写主档',
      actor: actorLabel(),
      at: nowIso(),
      remark,
    });
    audit('工单回写', 'workOrder', order.id, order.targetCode);
    return ok(
      order.onTime ? '已回写主档，工单按时完成' : '已回写主档，工单超过时限',
    );
  }

  function scanSla() {
    let count = 0;
    for (const order of db.value.workOrders) {
      if (!['escalated', 'open', 'review_domain'].includes(order.status)) {
        continue;
      }
      if (new Date(order.dueAt).getTime() > Date.now()) {
        continue;
      }
      order.escalateLevel += 1;
      order.status = 'escalated';
      order.dueAt = shiftHours(24);
      order.logs.unshift({
        action: '超时升级',
        actor: '系统',
        at: nowIso(),
        remark:
          order.escalateLevel >= 2
            ? '升级到主数据运营'
            : `升级到${DOMAIN_LABEL[order.domain]}负责人`,
      });
      count += 1;
    }
    if (count > 0) {
      audit('SLA 扫描', 'workOrder', '*', `升级 ${count} 张工单`);
    }
    return count;
  }

  function postReceipt(
    taskId: string,
    result: 'mismatch' | 'success',
    note: string,
  ) {
    const task = db.value.tasks.find((item) => item.id === taskId);
    if (!task) {
      return fail('分发任务不存在');
    }
    if (task.status !== 'pending') {
      return fail('该任务已核销');
    }
    task.status = result;
    task.receiptAt = nowIso();
    task.receiptNote = note;
    if (result === 'mismatch' && !task.diffWorkOrderId) {
      const due = shiftHours(24);
      const diff: WorkOrder = {
        createdAt: nowIso(),
        domain: 'mdm',
        dueAt: due,
        escalateLevel: 0,
        fields: [
          {
            hint: '核对下游回执与主档版本',
            key: 'note',
            label: '差异说明',
            required: true,
            value: note,
          },
        ],
        finishedAt: '',
        id: nextId('WO'),
        kind: 'diff_receipt',
        logs: [
          {
            action: '回执不一致转工单',
            actor: '系统',
            at: nowIso(),
            remark: `${task.targetSystem} ${task.idempotencyKey}`,
          },
        ],
        onTime: null,
        originDueAt: due,
        slaHours: 24,
        status: 'open',
        targetCode: task.masterCode,
        targetType: 'productSku',
        title: `回执差异 · ${task.masterCode} · ${task.targetSystem}`,
      };
      db.value.workOrders.unshift(diff);
      task.diffWorkOrderId = diff.id;
    }
    audit('登记回执', 'distTask', task.id, `${task.idempotencyKey} ${result}`);
    return ok(
      result === 'success'
        ? '回执一致，任务已核销'
        : `回执不一致，已转差异工单 ${task.diffWorkOrderId}`,
    );
  }

  function resolveCode(raw: string) {
    const folded = raw.trim().toLowerCase();
    if (!folded) {
      return { via: 'none' as const };
    }
    const sku = db.value.productSkus.find(
      (item) =>
        item.code.toLowerCase() === folded && item.governance !== 'rejected',
    );
    if (sku) {
      return {
        master: sku,
        masterType: 'productSku' as const,
        via: 'master' as const,
      };
    }
    const spu = db.value.spus.find(
      (item) =>
        item.code.toLowerCase() === folded && item.governance !== 'rejected',
    );
    if (spu) {
      return {
        master: spu,
        masterType: 'spu' as const,
        via: 'master' as const,
      };
    }
    const supply = db.value.supplySkus.find(
      (item) =>
        item.code.toLowerCase() === folded && item.governance !== 'rejected',
    );
    if (supply) {
      return {
        master: supply,
        masterType: 'supplySku' as const,
        via: 'master' as const,
      };
    }
    const alias = db.value.aliases.find(
      (item) => item.aliasCode.toLowerCase() === folded,
    );
    if (!alias) {
      return { via: 'none' as const };
    }
    const masterSku = db.value.productSkus.find(
      (item) => item.code === alias.masterCode,
    );
    const masterSpu = db.value.spus.find(
      (item) => item.code === alias.masterCode,
    );
    const masterSupply = db.value.supplySkus.find(
      (item) => item.code === alias.masterCode,
    );
    return {
      alias,
      master: masterSku || masterSpu || masterSupply,
      via: 'alias' as const,
    };
  }

  function recordQuery(raw: string) {
    const resolved = resolveCode(raw);
    audit('统一查询', 'query', raw.trim(), resolved.via);
    return resolved;
  }

  function acceptSuggestion(id: string) {
    const suggestion = db.value.suggestions.find((item) => item.id === id);
    if (!suggestion || suggestion.status !== 'pending') {
      return fail('建议不在待确认状态');
    }
    suggestion.status = 'accepted';
    const proposal = suggestion.proposal;
    if (proposal.action === 'reject_draft') {
      const order = makeOrder(
        'ai_accept',
        suggestion.title,
        '人工确认查重建议，进入变更。确认通过后才驳回草稿',
        suggestion.targetCode,
        proposal,
        [{ domain: 'mdm', group: 1, mode: 'approve', roleName: '主数据运营' }],
      );
      audit('确认 AI 建议', 'suggestion', id, order.id);
      return ok(`已转入变更 ${order.id}，尚未改主档`, order.id);
    }
    const patch = proposal.patch ?? {};
    const targetType = proposal.targetType || 'productSku';
    const targetCode = proposal.targetCode || suggestion.targetCode;
    const result = requestMasterChange(targetType, targetCode, patch);
    if (!result.ok) {
      suggestion.status = 'pending';
      return result;
    }
    const order = db.value.changeOrders.find((item) => item.id === result.id);
    if (order) {
      order.type = 'ai_accept';
      order.title = suggestion.title;
    }
    audit('确认 AI 建议', 'suggestion', id, result.id || '');
    return ok(`已转入变更 ${result.id}，审批通过后才回写`, result.id);
  }

  function rejectSuggestion(id: string, remark: string) {
    const suggestion = db.value.suggestions.find((item) => item.id === id);
    if (!suggestion || suggestion.status !== 'pending') {
      return fail('建议不在待确认状态');
    }
    suggestion.status = 'rejected';
    audit('驳回 AI 建议', 'suggestion', id, remark || '不采纳');
    return ok('已驳回建议，主档未改');
  }

  function scanSuggestions() {
    let added = 0;
    const exists = (type: string, target: string) =>
      db.value.suggestions.some(
        (item) => item.type === type && item.targetCode === target,
      );
    const active = db.value.productSkus.filter((item) => item.authoritative);
    for (const draft of db.value.productSkus.filter(
      (item) => !item.authoritative && item.governance !== 'rejected',
    )) {
      const hit = active.find(
        (item) =>
          normalize(item.name) === normalize(draft.name) ||
          (draft.gtin && item.gtin === draft.gtin),
      );
      if (hit && !exists('dedupe', draft.code)) {
        db.value.suggestions.unshift({
          createdAt: nowIso(),
          detail: `草稿 ${draft.code} 与权威主档 ${hit.code} 重合，建议只保留权威主档。`,
          id: nextId('AI'),
          proposal: { action: 'reject_draft', skuCode: draft.code },
          status: 'pending',
          targetCode: draft.code,
          title: `查重建议：${draft.name}`,
          type: 'dedupe',
        });
        added += 1;
      }
    }
    for (const sku of active) {
      const risky =
        /amazon|跨境/i.test(sku.channelHint) && sku.certRefs.length === 0;
      if (risky && !exists('risk', sku.code)) {
        db.value.suggestions.unshift({
          createdAt: nowIso(),
          detail: `${sku.name} 的建议渠道涉及跨境，认证引用为空。`,
          id: nextId('AI'),
          proposal: {
            action: 'patch',
            patch: { channelHint: '暂缓跨境，待认证引用' },
            targetCode: sku.code,
            targetType: 'productSku',
          },
          status: 'pending',
          targetCode: sku.code,
          title: `风险建议：${sku.name} 缺少认证引用`,
          type: 'risk',
        });
        added += 1;
      }
    }
    for (const spu of db.value.spus) {
      if (
        spu.name.includes('家居服') &&
        spu.categoryCode !== 'CAT-HOME' &&
        !exists('classify', spu.code)
      ) {
        db.value.suggestions.unshift({
          createdAt: nowIso(),
          detail: `${spu.name} 建议归入家居服类目。`,
          id: nextId('AI'),
          proposal: {
            action: 'patch',
            patch: { categoryCode: 'CAT-HOME' },
            targetCode: spu.code,
            targetType: 'spu',
          },
          status: 'pending',
          targetCode: spu.code,
          title: `归类建议：${spu.name}`,
          type: 'classify',
        });
        added += 1;
      }
    }
    return added;
  }

  function dedupeReport() {
    const active = db.value.productSkus.filter((item) => item.authoritative);
    const groups: Array<{ codes: string[]; key: string }> = [];
    const byGtin = new Map<string, string[]>();
    const byName = new Map<string, string[]>();
    for (const sku of active) {
      if (sku.gtin) {
        const list = byGtin.get(sku.gtin) ?? [];
        list.push(sku.code);
        byGtin.set(sku.gtin, list);
      }
      const spu = db.value.spus.find((item) => item.code === sku.spuCode);
      const key = `${normalize(sku.name)}|${spu?.brandCode ?? ''}`;
      const named = byName.get(key) ?? [];
      named.push(sku.code);
      byName.set(key, named);
    }
    for (const [key, codes] of byGtin) {
      if (codes.length > 1) {
        groups.push({ codes, key: `GTIN ${key}` });
      }
    }
    for (const [key, codes] of byName) {
      if (codes.length > 1) {
        groups.push({ codes, key: `名称 ${key}` });
      }
    }
    const suspects = db.value.productSkus
      .filter((item) => !item.authoritative && item.governance !== 'rejected')
      .flatMap((draft) => {
        const hit = active.find(
          (item) =>
            normalize(item.name) === normalize(draft.name) ||
            (draft.gtin !== '' && item.gtin === draft.gtin),
        );
        return hit
          ? [{ draft: draft.code, master: hit.code, name: draft.name }]
          : [];
      });
    return { groups, suspects };
  }

  function upsertRef(kind: RefKind, item: RefItem) {
    const list = refList(kind);
    const code = item.code.trim().toUpperCase();
    if (!code || !item.name.trim()) {
      return fail('编码和名称必填');
    }
    const found = list.find((row) => row.code === code);
    if (found) {
      found.name = item.name.trim();
      found.extra = item.extra;
      found.enabled = item.enabled;
      found.parentCode = item.parentCode;
      audit('维护基础资料', kind, code, '更新');
      return ok('已更新');
    }
    const checked = poolCheck(code);
    if (!checked.ok) {
      return checked;
    }
    list.unshift({
      code,
      enabled: item.enabled,
      extra: item.extra,
      name: item.name.trim(),
      parentCode: item.parentCode,
    });
    audit('维护基础资料', kind, code, '新增');
    return ok('已新增');
  }

  function removeRef(kind: RefKind, code: string) {
    const used =
      (kind === 'brand' &&
        db.value.spus.some((item) => item.brandCode === code)) ||
      (kind === 'category' &&
        db.value.spus.some((item) => item.categoryCode === code)) ||
      (kind === 'color' &&
        db.value.productSkus.some((item) => item.colorCode === code)) ||
      (kind === 'size' &&
        db.value.productSkus.some((item) => item.sizeCode === code)) ||
      (kind === 'unit' &&
        db.value.supplySkus.some((item) => item.uom === code));
    if (used) {
      return fail('已被主档引用，不能删除');
    }
    const list = refList(kind);
    const index = list.findIndex((item) => item.code === code);
    if (index !== -1) {
      list.splice(index, 1);
    }
    audit('维护基础资料', kind, code, '删除');
    return ok('已删除');
  }

  function upsertUnitConversion(item: UnitConversion) {
    const fromCode = item.fromCode.trim().toUpperCase();
    const toCode = item.toCode.trim().toUpperCase();
    if (!fromCode || !toCode) {
      return fail('源单位和目标单位必选');
    }
    if (fromCode === toCode) {
      return fail('源单位和目标单位不能相同');
    }
    if (!Number.isFinite(item.ratio) || item.ratio <= 0) {
      return fail('换算率必须大于 0');
    }
    const units = db.value.units;
    if (!units.some((row) => row.code === fromCode)) {
      return fail('源单位不存在');
    }
    if (!units.some((row) => row.code === toCode)) {
      return fail('目标单位不存在');
    }
    const list = db.value.unitConversions;
    if (item.code) {
      const found = list.find((row) => row.code === item.code);
      if (!found) {
        return fail('换算关系不存在');
      }
      const dup = list.some(
        (row) =>
          row.code !== item.code &&
          row.fromCode === fromCode &&
          row.toCode === toCode &&
          row.ratio === item.ratio,
      );
      if (dup) {
        return fail('相同的换算关系已存在');
      }
      found.fromCode = fromCode;
      found.toCode = toCode;
      found.ratio = item.ratio;
      found.remark = item.remark.trim();
      found.enabled = item.enabled;
      audit('维护单位转换', 'unit', found.code, '更新');
      return ok('已更新');
    }
    const dup = list.some(
      (row) =>
        row.fromCode === fromCode &&
        row.toCode === toCode &&
        row.ratio === item.ratio,
    );
    if (dup) {
      return fail('相同的换算关系已存在');
    }
    const code = nextId('UC');
    list.unshift({
      code,
      enabled: item.enabled,
      fromCode,
      ratio: item.ratio,
      remark: item.remark.trim(),
      toCode,
    });
    audit('维护单位转换', 'unit', code, '新增');
    return ok('已新增', code);
  }

  function removeUnitConversion(code: string) {
    const list = db.value.unitConversions;
    const index = list.findIndex((item) => item.code === code);
    if (index === -1) {
      return fail('换算关系不存在');
    }
    list.splice(index, 1);
    audit('维护单位转换', 'unit', code, '删除');
    return ok('已删除');
  }

  function setActor(id: string) {
    actorId.value = id;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ACTOR_KEY, id);
    }
  }

  function resetDemo() {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(DB_KEY);
    }
    db.value = createSeed();
    scanSla();
    return ok('已恢复演示数据');
  }

  const metrics = computed(() => {
    const skus = db.value.productSkus.filter(
      (item) => item.authoritative && item.governance === 'active',
    );
    let checks = 0;
    let passed = 0;
    for (const sku of skus) {
      const spu = db.value.spus.find((item) => item.code === sku.spuCode);
      const supplies = db.value.supplySkus.filter(
        (item) => item.productSkuCode === sku.code,
      );
      const list = productChecks(sku, spu, supplies);
      checks += list.length;
      passed += list.filter((item) => item.ok).length;
    }
    const supplies = db.value.supplySkus.filter(
      (item) => item.governance !== 'rejected',
    );
    const mskus = db.value.mskus.filter(
      (item) => item.governance !== 'rejected',
    );
    let coverOk = 0;
    for (const supply of supplies) {
      if (
        db.value.productSkus.some(
          (item) =>
            item.code === supply.productSkuCode &&
            item.governance !== 'rejected',
        )
      ) {
        coverOk += 1;
      }
    }
    for (const msku of mskus) {
      const supply = db.value.supplySkus.find(
        (item) => item.code === msku.supplySkuCode,
      );
      if (
        supply &&
        supply.productSkuCode === msku.productSkuCode &&
        supply.governance !== 'rejected'
      ) {
        coverOk += 1;
      }
    }
    const coverAll = supplies.length + mskus.length;
    const tasks = db.value.tasks;
    const acked = tasks.filter((item) => item.status !== 'pending');
    const success = tasks.filter((item) => item.status === 'success');
    const done = db.value.workOrders.filter((item) => item.status === 'done');
    const onTime = done.filter((item) => item.onTime);
    const report = dedupeReport();
    return {
      completeRate: checks ? passed / checks : 1,
      consistency: acked.length > 0 ? success.length / acked.length : 1,
      coverRate: coverAll ? coverOk / coverAll : 1,
      dup: report.groups.length,
      onlineRate:
        skus.length > 0
          ? skus.filter(
              (item) => item.source === 'plm' || item.source === 'center',
            ).length / skus.length
          : 1,
      receiptRate: tasks.length > 0 ? acked.length / tasks.length : 1,
      skuCount: skus.length,
      slaRate: done.length > 0 ? onTime.length / done.length : 1,
    };
  });

  const headerNotices = computed(() => {
    const domain = actor().domain;
    const notices: Array<{
      date: string;
      id: string;
      link: string;
      message: string;
      title: string;
    }> = [];
    for (const order of db.value.changeOrders) {
      if (order.status !== 'approving') {
        continue;
      }
      const node = order.nodes.find((item) => pendingForMe(item));
      if (!node) {
        continue;
      }
      notices.push({
        date: fmt(order.createdAt),
        id: order.id,
        link: '/mdm/approval/inbox',
        message: order.summary,
        title: order.title,
      });
    }
    for (const order of db.value.workOrders) {
      const mine =
        ['escalated', 'open'].includes(order.status) &&
        (order.domain === domain ||
          (order.escalateLevel >= 2 && domain === 'mdm'));
      const review =
        (order.status === 'review_domain' &&
          (order.domain === domain ||
            (order.escalateLevel >= 2 && domain === 'mdm'))) ||
        (order.status === 'review_mdm' && domain === 'mdm');
      if (!mine && !review) {
        continue;
      }
      notices.push({
        date: fmt(order.createdAt),
        id: order.id,
        link: '/mdm/ticket/list',
        message: order.title,
        title: review ? '待审核工单' : '待补录工单',
      });
    }
    return notices.slice(0, 8);
  });

  watch(
    db,
    (value) => {
      if (dbNeedsReseed(value)) {
        db.value = createSeed();
        return;
      }
      ensureLifeConfig(value);
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(DB_KEY, JSON.stringify(value));
      }
    },
    { deep: true, immediate: true },
  );

  watch(actorId, (value) => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ACTOR_KEY, value);
    }
  });

  scanSla();

  return {
    ACTORS,
    acceptSuggestion,
    actorId,
    addPayload,
    approveChange,
    bindMsku,
    controlOf,
    addDomainLife,
    createCenterLifecycle,
    createNonRd,
    createNonRdSpu,
    createSku,
    createSupply,
    lowerTemplate,
    db,
    dedupeReport,
    derive,
    fillWorkOrder,
    fmt,
    headerNotices,
    intakePlm,
    linkSystemStatuses,
    mapDomainLife,
    metrics,
    pct,
    pendingForMe,
    publishSku,
    poolCheck,
    postReceipt,
    previewNonRd,
    recordQuery,
    raiseTemplate,
    rejectChange,
    rejectSuggestion,
    removeCenterLifecycle,
    removeCategory,
    removeCodeRule,
    removeDomainLife,
    removeFieldDef,
    removeProductClass,
    removeProductType,
    removeRef,
    requestAlias,
    requestLifecycle,
    requestMasterChange,
    requestRelation,
    resetDemo,
    resolveCode,
    reviewWorkOrder,
    saveCategory,
    saveCodeRule,
    saveFieldDef,
    saveFieldTemplate,
    saveFlow,
    saveProductClass,
    saveProductType,
    scanSla,
    setCenterGate,
    scanSuggestions,
    setActor,
    submitSkuProfile,
    syncDomainLife,
    submitWorkOrder,
    syncPlm,
    updateCenterLifecycle,
    upsertRef,
    removeUnitConversion,
    upsertUnitConversion,
  };
});
