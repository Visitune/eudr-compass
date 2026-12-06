/** Domain types — pure TypeScript, no React and no DOM access. */

export type Role =
  | 'operator'
  | 'operator_simplified'
  | 'downstream_operator'
  | 'trader'
  | 'out_of_scope'
  | 'to_verify'

export type Size = 'micro' | 'small' | 'medium' | 'large'
export type Commodity = 'cattle' | 'cocoa' | 'coffee' | 'oil_palm' | 'rubber' | 'soy' | 'wood'
export type Activity =
  | 'first_placing'
  | 'export_first'
  | 'downstream_processing'
  | 'trading'
  | 'primary_production'
export type Tri = 'yes' | 'no' | 'unknown'
export type ProductStatus = 'in_scope' | 'out_of_scope' | 'to_verify'
export type OriginRisk = 'all_low' | 'mixed_or_standard' | 'has_high'
export type ConditionKind = 'non_pme' | 'first_downstream'

export interface LocalizedText {
  fr: string
  en: string
}

export interface LegalRef {
  label: string
  ref: string
  verified: boolean
}

export interface Workspace {
  id: string
  name: string
  clientName?: string
  createdAt: string
}

export interface Entity {
  id: string
  workspaceId: string
  legalName: string
  establishment: 'eu' | 'non_eu'
  hasEuRepresentative?: boolean
  size: Size
  eori?: string
  country: string
  isNaturalPerson?: boolean
  establishedSmeBy31122024?: Tri
}

export type TimberPlacedPeriod = 'before_2026_12_30' | 'from_2026_12_30_to_2029' | 'from_2029_12_31' | 'unknown'

export interface Flow {
  id: string
  workspaceId: string
  entityId: string
  label?: string
  activity: Activity
  commodity: Commodity
  originCountries: string[]
  productIds: string[]
  supplierUpstreamOperator: Tri
  producesOwnCommodity: Tri
  exportProductAlreadyCovered?: Tri
  supplierKnownOperatorWithoutReference?: Tri
  /** Timber only: produced before 29/06/2023 (Reg. 2023/1115, Art. 37(2)). */
  timberProducedBefore29062023?: Tri
  /** Timber only: period in which the timber is placed on the market. */
  timberPlacedPeriod?: TimberPlacedPeriod
  productStatus?: ProductStatus
  createdAt: string
}

export interface ProductResult {
  status: ProductStatus
  reasons: { code: string; params?: Record<string, string | number | boolean> }[]
  matched: {
    cn: string
    label: LocalizedText
    status: 'in_scope' | 'removed' | 'added'
    partial: boolean
    effectiveFrom: string
  } | null
  referenceDate: string
  rulePackVersion: string
  computedAt: string
}

export interface Product {
  id: string
  workspaceId: string
  sku: string
  label: string
  cn?: string
  classification?: ProductResult
  createdAt: string
}

export interface Partner {
  id: string
  workspaceId: string
  kind: 'supplier' | 'customer'
  name: string
  address: string
  email?: string
  country: string
  role?: string
}

export interface Lot {
  id: string
  workspaceId: string
  productId: string
  supplierId?: string
  customerId?: string
  quantity: number
  unit: 'kg' | 't' | 'pcs'
  receivedAt?: string
  reference?: string
}

export interface DdsReference {
  id: string
  workspaceId: string
  lotId: string
  kind: 'dds_reference' | 'simplified_declaration_identifier'
  reference: string
  verificationNumber?: string
  receivedAt: string
  source?: string
  note?: string
}

export interface DecisionRecord {
  id: string
  workspaceId: string
  flowId?: string
  type: 'qualification' | 'classification'
  input: unknown
  result: unknown
  rulePackVersion: string
  createdAt: string
}

export interface AuditEntry {
  id: string
  workspaceId: string
  ts: string
  actor: string
  action: string
  payload: unknown
  /** Monotonic position inside the workspace chain. */
  seq?: number
  prevHash: string
  hash: string
}

export interface QualificationResult {
  flowId: string
  role: Role
  applicationDate: string
  obligations: string[]
  mustRegisterInInformationSystem: boolean
  warnings: string[]
  blocking: boolean
  legalRefs: LegalRef[]
  decisionTrace: { ruleId: string; matched: boolean }[]
  rulePackVersion: string
  computedAt: string
  productStatus?: ProductStatus
  derived: {
    size: Size
    originRisk: OriginRisk
    establishment: 'eu' | 'non_eu'
    activity: Activity
    isEutrProduct: boolean
    addedProduct: boolean
  }
}

/* ---------- Legal data ---------- */

export interface AnnexIEntry {
  cn: string
  level: 'chapter' | 'heading' | 'subheading' | 'cn8'
  partial?: boolean
  commodity: Commodity
  label: LocalizedText
  status: 'in_scope' | 'removed' | 'added'
  effectiveFrom: string
  effectiveTo?: string
  exemptionHints?: ('waste' | 'second_hand' | 'packaging' | 'samples' | 'medicinal')[]
  source: string
  verified: boolean
}

export interface Signal {
  id: string
  commodity: Commodity
  terms: string[]
  note: LocalizedText
}

export interface SubnationalRisk {
  country: string
  region: string
  level: 'low' | 'high'
}

export interface CountryRiskData {
  version: string
  source: string
  retrievedAt: string
  verified: boolean
  todo?: string
  low: string[]
  high: string[]
  subnational: SubnationalRisk[]
}

export interface SmeThresholds {
  version: string
  source: string
  retrievedAt: string
  verified: boolean
  todo?: string
  currency: string
  categories: Record<
    Size,
    { employeesMax: number | null; turnoverMax: number | null; balanceSheetMax: number | null }
  >
}

export interface Citation {
  id: string
  instrument: string
  article: LocalizedText
  via?: string
  /** Verbatim extract of the official text (language: extractLang). */
  extract: string
  extractLang: 'fr' | 'en'
  url: string
  localFile: string
  retrievedAt: string
  verified: boolean
  todo?: string
}

export interface LegalSource {
  id: string
  title: string
  url: string
  retrievedAt: string
  verified: boolean
  todo?: string
}

export interface Obligation {
  id: string
  label: LocalizedText
  description: LocalizedText
  appliesTo: Role[]
  condition: ConditionKind | null
  legalRef: LegalRef
  /** Ids of data/legal/citations.json giving the exact provisions. */
  citations: string[]
  /** Documents or data the user must produce or prepare for this obligation. */
  deliverables: LocalizedText[]
}

export interface RuleCondition {
  field: string
  op: 'eq' | 'ne' | 'in' | 'notIn'
  value: string | string[] | boolean
}

export interface QualificationRule {
  id: string
  when: { all?: RuleCondition[]; any?: RuleCondition[] }
  then: {
    role: Role
    warnings?: string[]
    warningsIf?: RuleCondition & { warning: string }
  }
}

export interface RulePack {
  version: string
  effectiveFrom: string
  source: string
  verified: boolean
  legalRefs: LegalRef[]
  rules: QualificationRule[]
  postProcessing: string[]
}

export interface DatesConfig {
  version: string
  source: string
  verified: boolean
  default: string
  deferred: string
  addedProducts: string
  eutrEnd: string
  eutrAnnex?: {
    verified: boolean
    source: string
    retrievedAt?: string
    cnPrefixes: string[]
    caveats?: string[]
    notCovered?: string[]
  }
  eutrProxy?: { verified: boolean; todo?: string }
  transition?: { source: string; producedBefore: string; placedFrom: string; art3From: string }
  notes: LocalizedText
}

export interface ReferenceFormat {
  version: string
  verified: boolean
  pattern: string
  description: LocalizedText
}

export interface LegalData {
  annexI: AnnexIEntry[]
  signals: Signal[]
  countryRisk: CountryRiskData
  smeThresholds: SmeThresholds
  legalSources: LegalSource[]
  citations: Citation[]
  annexNotes: { id: string; en: string; fr: string }[]
  obligations: Obligation[]
  rules: RulePack
  dates: DatesConfig
  referenceFormat: ReferenceFormat
}

export interface BomRecord {
  id: string
  workspaceId: string
  sku: string
  lines: { ingredient: string; percent: string; signals: string[] }[]
}

export interface WorkspaceBundle {
  workspace: Workspace
  entities: Entity[]
  flows: Flow[]
  products: Product[]
  partners: Partner[]
  lots: Lot[]
  references: DdsReference[]
  decisions: DecisionRecord[]
  boms?: BomRecord[]
  audit: AuditEntry[]
  exportedAt: string
  format: 'eudr-compass/workspace@1'
  disclaimer?: string
}
