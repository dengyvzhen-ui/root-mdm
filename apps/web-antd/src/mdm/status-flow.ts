import type { Database, Lifecycle } from './types';

const NEXT_PAIRS: Array<[string, string]> = [
  ['pending_shelf', 'on_sale'],
  ['pending_shelf', 'GA'],
  ['on_sale', 'clearance'],
  ['on_sale', 'GA'],
  ['on_sale', 'marketing_end'],
  ['on_sale', 'cancelled'],
  ['GA', 'clearance'],
  ['clearance', 'delisted'],
  ['marketing_end', 'delisted'],
];

export function centerNameOf(db: Partial<Database>, code: string) {
  const centers = Array.isArray(db.centerLifecycles) ? db.centerLifecycles : [];
  return centers.find((item) => item.code === code)?.name ?? code;
}

export function asLifecycle(code: string): Lifecycle | undefined {
  if (code === 'cancelled') {
    return 'cancelled';
  }
  if (code === 'clearance') {
    return 'clearance';
  }
  if (code === 'delisted') {
    return 'delisted';
  }
  if (code === 'marketing_end') {
    return 'marketing_end';
  }
  if (code === 'on_sale') {
    return 'on_sale';
  }
  if (code === 'pending_shelf') {
    return 'pending_shelf';
  }
  return undefined;
}

export function ensureStatusRules(db: Partial<Database>) {
  if (!Array.isArray(db.statusRules)) {
    db.statusRules = [];
  }
  const rules = db.statusRules;
  const centers = Array.isArray(db.centerLifecycles) ? db.centerLifecycles : [];
  const codes = new Set(centers.map((item) => item.code));
  const targets = ['sku', 'spu'] as const;
  for (const target of targets) {
    for (const center of centers) {
      const id = `${target}:same:${center.code}`;
      if (rules.some((item) => item.id === id)) {
        continue;
      }
      rules.push({
        flowCode: '',
        fromCode: center.code,
        id,
        kind: 'same',
        target,
        toCode: center.code,
      });
    }
  }
  if (db.statusRulesReady) {
    return;
  }
  for (const target of targets) {
    for (const pair of NEXT_PAIRS) {
      const fromCode = pair[0];
      const toCode = pair[1];
      if (!codes.has(fromCode) || !codes.has(toCode)) {
        continue;
      }
      const id = `${target}:next:${fromCode}:${toCode}`;
      if (rules.some((item) => item.id === id)) {
        continue;
      }
      rules.push({
        flowCode: '',
        fromCode,
        id,
        kind: 'next',
        target,
        toCode,
      });
    }
  }
  db.statusRulesReady = true;
}

export function ensureGovernedStatus(db: Partial<Database>) {
  if (Array.isArray(db.productSkus)) {
    for (const sku of db.productSkus) {
      if (!sku.profile) {
        sku.profile = {};
      }
      if (!sku.profile.statusCode) {
        sku.profile.statusCode = sku.lifecycle;
      }
      if (!sku.profile.skuStatus) {
        sku.profile.skuStatus = centerNameOf(
          db,
          sku.profile.statusCode || sku.lifecycle,
        );
      }
    }
  }
  if (!Array.isArray(db.spus)) {
    return;
  }
  for (const spu of db.spus) {
    if (typeof spu.lifecycle === 'string' && spu.lifecycle !== '') {
      continue;
    }
    spu.lifecycle = spu.governance === 'active' ? 'on_sale' : 'pending_shelf';
  }
}
