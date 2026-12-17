export type Domain =
  | 'finance'
  | 'mdm'
  | 'purchase'
  | 'quality'
  | 'rd'
  | 'sales'
  | 'supply';

export type Lifecycle =
  | 'cancelled'
  | 'clearance'
  | 'delisted'
  | 'marketing_end'
  | 'on_sale'
  | 'pending_shelf';

export type Track = 'non_rd' | 'rd';
export type Governance = 'active' | 'approving' | 'draft' | 'rejected';
export type AliasType = 'channel' | 'history' | 'platform' | 'plm';
export type RefKind =
  | 'attribute'
  | 'brand'
  | 'category'
  | 'color'
  | 'size'
  | 'unit';
export type Source = 'center' | 'plm';

export interface RefItem {
  code: string;
  enabled: boolean;
  extra: string;
  name: string;
  parentCode: string;
}

export interface CertRef {
  name: string;
  qmsId: string;
  status: string;
}

export interface Spu {
  authoritative: boolean;
  brandCode: string;
  categoryCode: string;
  code: string;
  createdAt: string;
  governance: Governance;
  name: string;
  source: Source;
  track: Track;
  updatedAt: string;
  version: number;
}

export interface ClearanceLine {
  country: string;
  hsCode: string;
  price: string;
  rate: string;
}

export interface ComboLine {
  qty: string;
  skuCode: string;
}

export interface ProductClass {
  code: string;
  createdAt: string;
  level: number;
  name: string;
  parentCode: string;
  source: 'non_rd' | 'rd';
  status: 'active' | 'disabled';
  tag: string;
}

export interface ProductType {
  code: string;
  creatable: boolean;
  createdAt: string;
  name: string;
  panes: string[];
  parentCode: string;
  shortCode: string;
}

export interface SkuCategory {
  childCodes: string[];
  code: string;
  createdAt: string;
  level: 1 | 2 | 3;
  name: string;
}

export interface FieldDef {
  auto?: boolean;
  code: string;
  createdAt: string;
  elementCodes: string[];
  input: 'select' | 'text';
  kind: 'element' | 'project';
  name: string;
  options?: string[];
  plm?: boolean;
  required?: boolean;
  table?: 'clearance' | 'combo';
  unit?: string;
}

export interface TemplatePick {
  elementCodes: string[];
  projectCode: string;
}

export interface FieldSnapshotItem {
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
}

export interface TemplateVersion {
  createdAt: string;
  note: string;
  picks: TemplatePick[];
  snapshot: FieldSnapshotItem[];
  version: number;
}

export interface FieldTemplate {
  code: string;
  createdAt: string;
  currentVersion: number;
  draft: TemplatePick[];
  name: string;
  versions: TemplateVersion[];
}

export interface CodeRule {
  code: string;
  example: string;
  name: string;
  pattern: string;
  remark: string;
  source: 'non_rd' | 'rd';
}

export interface ProductSku {
  authoritative: boolean;
  certRefs: CertRef[];
  channelHint: string;
  clearanceLines?: ClearanceLine[];
  code: string;
  comboLines?: ComboLine[];
  colorCode: string;
  createdAt: string;
  derivedFrom: string;
  governance: Governance;
  gtin: string;
  hsCode: string;
  lifecycle: Lifecycle;
  name: string;
  plmCode: string;
  plmStatus: string;
  categoryPath?: string[];
  codeRuleCode?: string;
  fieldSnapshot?: FieldSnapshotItem[];
  profile?: Record<string, string>;
  sizeCode: string;
  skuTypeCode?: string;
  templateCode?: string;
  templateVersion?: number;
  source: Source;
  spec: string;
  spuCode: string;
  track: Track;
  updatedAt: string;
  version: number;
}

export interface SupplySku {
  authoritative: boolean;
  bizStatus: string;
  boxSpec: string;
  code: string;
  createdAt: string;
  governance: Governance;
  inheritedFrom: string;
  productSkuCode: string;
  quote: number;
  supplierCode: string;
  supplierName: string;
  uom: string;
  updatedAt: string;
  version: number;
}

export interface Msku {
  authoritative: boolean;
  bizStatus: string;
  code: string;
  createdAt: string;
  governance: Governance;
  listingStatus: string;
  productSkuCode: string;
  shop: string;
  site: string;
  supplySkuCode: string;
  updatedAt: string;
  version: number;
}

export interface AliasRecord {
  aliasCode: string;
  aliasType: AliasType;
  createdAt: string;
  masterCode: string;
  masterType: 'productSku' | 'spu' | 'supplySku';
}

export interface PackageRel {
  id: string;
  inheritedFrom: string;
  level: string;
  productSkuCode: string;
  spec: string;
}

export interface SubstituteRel {
  id: string;
  productSkuCode: string;
  reason: string;
  substituteCode: string;
}

export interface ComboRel {
  comboSkuCode: string;
  id: string;
  partSkuCode: string;
  qty: number;
}

export interface ApprovalNode {
  actorId?: string;
  actorName: string;
  assignMode?: 'person' | 'role';
  at: string;
  domain: Domain;
  group: number;
  id: string;
  mode: 'approve' | 'countersign';
  remark: string;
  roleName: string;
  status: 'approved' | 'pending' | 'rejected' | 'waiting';
}

export type ChangeType =
  | 'ai_accept'
  | 'alias_bind'
  | 'create_non_rd'
  | 'derive'
  | 'intake_rd'
  | 'lifecycle_non_rd'
  | 'master_change'
  | 'msku_bind'
  | 'relation'
  | 'supply_create';

export interface ChangePayload {
  action?: string;
  alias?: AliasRecord;
  clearanceLines?: ClearanceLine[];
  combo?: ComboRel;
  comboLines?: ComboLine[];
  msku?: Msku;
  mskuCodes?: string[];
  packageRel?: PackageRel;
  patch?: Record<string, string>;
  profile?: Record<string, string>;
  relationKind?: 'combo' | 'package' | 'substitute';
  skuCode?: string;
  skuTypeCode?: string;
  spuCode?: string;
  substitute?: SubstituteRel;
  supply?: SupplySku;
  supplyCodes?: string[];
  targetCode?: string;
  targetType?: string;
}

export interface LogLine {
  action: string;
  actor: string;
  at: string;
  remark: string;
}

export interface ChangeOrder {
  createdAt: string;
  createdBy: string;
  id: string;
  logs: LogLine[];
  nodes: ApprovalNode[];
  payload: ChangePayload;
  status: 'approved' | 'approving' | 'rejected';
  summary: string;
  targetCode: string;
  title: string;
  type: ChangeType;
}

export interface WorkField {
  hint: string;
  key: string;
  label: string;
  required: boolean;
  value: string;
}

export interface WorkOrder {
  createdAt: string;
  domain: Domain;
  dueAt: string;
  escalateLevel: number;
  fields: WorkField[];
  finishedAt: string;
  id: string;
  kind: 'diff_receipt' | 'missing_field' | 'supplement';
  paneKey?: string;
  paneLabel?: string;
  logs: LogLine[];
  onTime: boolean | null;
  originDueAt: string;
  slaHours: number;
  status:
    | 'done'
    | 'escalated'
    | 'open'
    | 'rejected'
    | 'review_domain'
    | 'review_mdm';
  targetCode: string;
  targetType: 'productSku' | 'spu' | 'supplySku';
  title: string;
}

export interface FlowNodeTemplate {
  actorId?: string;
  assignMode?: 'person' | 'role';
  domain: Domain;
  group: number;
  mode: 'approve' | 'countersign';
  roleName: string;
}

export interface FlowTemplate {
  code: string;
  name: string;
  nodes: FlowNodeTemplate[];
  scene: string;
}

export interface PlmPayload {
  boxSpec: string;
  brandCode: string;
  categoryCode: string;
  certs: CertRef[];
  gtin: string;
  hsCode: string;
  id: string;
  name: string;
  plmCode: string;
  plmStatus: string;
  quote: number;
  receivedAt: string;
  spec: string;
  status: 'intaken' | 'pending' | 'rejected';
  supplierCode: string;
  supplierName: string;
  uom: string;
}

export interface DistTask {
  createdAt: string;
  diffWorkOrderId: string;
  id: string;
  idempotencyKey: string;
  masterCode: string;
  masterType: 'msku' | 'productSku' | 'supplySku';
  receiptAt: string;
  receiptNote: string;
  status: 'mismatch' | 'pending' | 'success';
  targetSystem: string;
  version: number;
}

export interface AiSuggestion {
  createdAt: string;
  detail: string;
  id: string;
  proposal: ChangePayload;
  status: 'accepted' | 'pending' | 'rejected';
  targetCode: string;
  title: string;
  type: 'classify' | 'dedupe' | 'risk';
}

export interface AuditLog {
  action: string;
  actor: string;
  at: string;
  detail: string;
  id: string;
  objectCode: string;
  objectType: string;
}

export interface UnitConversion {
  code: string;
  enabled: boolean;
  fromCode: string;
  ratio: number;
  remark: string;
  toCode: string;
}

export type LifeSystem =
  | 'erp'
  | 'material'
  | 'purchase'
  | 'rd'
  | 'sales'
  | 'supply';

export interface CenterLifecycle {
  allowBulk: boolean;
  allowPurchase: boolean;
  allowReplenish: boolean;
  allowSale: boolean;
  builtin: boolean;
  code: string;
  name: string;
  no: number;
  rule: string;
  statusCode: string;
}

export interface DomainLifeStatus {
  centerCode: string;
  code: string;
  id: string;
  name: string;
  origin: 'manual' | 'sync';
  remark: string;
  syncedAt: string;
  system: LifeSystem;
}

export interface Database {
  aliases: AliasRecord[];
  attributes: RefItem[];
  brands: RefItem[];
  categories: RefItem[];
  centerLifecycles: CenterLifecycle[];
  changeOrders: ChangeOrder[];
  codeRules: CodeRule[];
  colors: RefItem[];
  combos: ComboRel[];
  domainLifeStatuses: DomainLifeStatus[];
  fieldDefs: FieldDef[];
  fieldTemplates: FieldTemplate[];
  flows: FlowTemplate[];
  logs: AuditLog[];
  mskus: Msku[];
  packages: PackageRel[];
  payloads: PlmPayload[];
  productClasses: ProductClass[];
  productSkus: ProductSku[];
  productTypes: ProductType[];
  skuCategories: SkuCategory[];
  schema: number;
  seq: Record<string, number>;
  sizes: RefItem[];
  spus: Spu[];
  substitutes: SubstituteRel[];
  suggestions: AiSuggestion[];
  supplySkus: SupplySku[];
  tasks: DistTask[];
  unitConversions: UnitConversion[];
  units: RefItem[];
  workOrders: WorkOrder[];
}

export interface NonRdForm {
  boxSpec: string;
  brandCode: string;
  categoryCode: string;
  certQmsId: string;
  channelHint: string;
  colorCode: string;
  gtin: string;
  hsCode: string;
  mskuCode: string;
  quote: number;
  shop: string;
  site: string;
  sizeCode: string;
  skuCode: string;
  skuName: string;
  spec: string;
  spuCode: string;
  spuMode: 'existing' | 'new';
  spuName: string;
  supplierCode: string;
  supplierName: string;
  uom: string;
}

export interface ActionResult {
  extra?: string[];
  id?: string;
  message: string;
  ok: boolean;
}
