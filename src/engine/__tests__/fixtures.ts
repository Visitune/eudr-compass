import rulesFile from '@data/rules/qualification.json'
import obligationsFile from '@data/rules/obligations.json'
import datesFile from '@data/rules/dates.json'
import referenceFormatFile from '@data/rules/reference-format.json'
import type {
  AnnexIEntry,
  Entity,
  Flow,
  LegalData,
  Product,
  ProductResult,
  Role,
} from '@/domain/types'

/**
 * Deterministic legal fixtures for engine tests.
 * Production data lives in `data/`; tests must not depend on its verification state.
 */

export const testAnnex: AnnexIEntry[] = [
  {
    cn: '1806',
    level: 'heading',
    commodity: 'cocoa',
    label: { fr: 'Chocolat', en: 'Chocolate' },
    status: 'in_scope',
    effectiveFrom: '2024-12-30',
    source: 'fixture',
    verified: true,
  },
  {
    cn: '1801',
    level: 'heading',
    commodity: 'cocoa',
    label: { fr: 'Fèves de cacao', en: 'Cocoa beans' },
    status: 'in_scope',
    effectiveFrom: '2024-12-30',
    source: 'fixture',
    verified: true,
  },
  {
    cn: '1516',
    level: 'heading',
    partial: true,
    commodity: 'oil_palm',
    label: { fr: 'Graisses et huiles (ex)', en: 'Fats and oils (ex)' },
    status: 'in_scope',
    effectiveFrom: '2024-12-30',
    source: 'fixture',
    verified: true,
  },
  {
    cn: '3004',
    level: 'heading',
    commodity: 'soy',
    label: { fr: 'Médicaments', en: 'Medicaments' },
    status: 'in_scope',
    effectiveFrom: '2024-12-30',
    exemptionHints: ['medicinal'],
    source: 'fixture',
    verified: true,
  },
  {
    cn: '4101',
    level: 'heading',
    commodity: 'cattle',
    label: { fr: 'Cuirs et peaux bruts', en: 'Raw hides and skins' },
    status: 'in_scope',
    effectiveFrom: '2024-12-30',
    effectiveTo: '2026-09-18',
    source: 'fixture',
    verified: true,
  },
  {
    cn: '4101',
    level: 'heading',
    commodity: 'cattle',
    label: { fr: 'Cuirs et peaux bruts', en: 'Raw hides and skins' },
    status: 'removed',
    effectiveFrom: '2026-09-18',
    source: 'fixture',
    verified: true,
  },
  {
    cn: '2101 11',
    level: 'subheading',
    commodity: 'coffee',
    label: { fr: 'Café soluble', en: 'Soluble coffee' },
    status: 'added',
    effectiveFrom: '2027-12-30',
    source: 'fixture',
    verified: true,
  },
  {
    cn: 'ex 1516 20',
    level: 'heading',
    partial: true,
    commodity: 'oil_palm',
    label: { fr: 'Huiles végétales hydrogénées (ex)', en: 'Hydrogenated vegetable oils (ex)' },
    status: 'added',
    effectiveFrom: '2027-12-30',
    source: 'fixture',
    verified: true,
  },
]

export const testData: LegalData = {
  annexI: testAnnex,
  citations: [],
  annexNotes: [],
  signals: [
    {
      id: 'sig_cocoa',
      commodity: 'cocoa',
      terms: ['chocolat', 'cacao', 'chocolate', 'cocoa'],
      note: { fr: 'Signal cacao', en: 'Cocoa signal' },
    },
    {
      id: 'sig_palm',
      commodity: 'oil_palm',
      terms: ['huile de palme', 'palm oil'],
      note: { fr: 'Signal palme', en: 'Palm signal' },
    },
  ],
  countryRisk: {
    version: 'test',
    source: 'fixture',
    retrievedAt: '2026-12-06',
    verified: true,
    low: ['FR', 'DE'],
    high: ['BR'],
    subnational: [],
  },
  smeThresholds: {
    version: 'test',
    source: 'fixture',
    retrievedAt: '2026-12-06',
    verified: true,
    currency: 'EUR',
    categories: {
      micro: { employeesMax: 9, turnoverMax: 2_000_000, balanceSheetMax: 2_000_000 },
      small: { employeesMax: 49, turnoverMax: 10_000_000, balanceSheetMax: 10_000_000 },
      medium: { employeesMax: 249, turnoverMax: 50_000_000, balanceSheetMax: 43_000_000 },
      large: { employeesMax: null, turnoverMax: null, balanceSheetMax: null },
    },
  },
  legalSources: [],
  obligations: obligationsFile.obligations as LegalData['obligations'],
  rules: rulesFile as unknown as LegalData['rules'],
  dates: datesFile as unknown as LegalData['dates'],
  referenceFormat: referenceFormatFile as unknown as LegalData['referenceFormat'],
}

export function makeEntity(overrides: Partial<Entity> = {}): Entity {
  return {
    id: 'ent_test',
    workspaceId: 'ws_test',
    legalName: 'Test SARL',
    establishment: 'eu',
    size: 'large',
    country: 'FR',
    isNaturalPerson: false,
    establishedSmeBy31122024: 'unknown',
    ...overrides,
  }
}

export function makeFlow(overrides: Partial<Flow> = {}): Flow {
  return {
    id: 'flow_test',
    workspaceId: 'ws_test',
    entityId: 'ent_test',
    activity: 'first_placing',
    commodity: 'cocoa',
    originCountries: ['CI'],
    productIds: [],
    supplierUpstreamOperator: 'unknown',
    producesOwnCommodity: 'no',
    createdAt: '2026-12-06T00:00:00.000Z',
    ...overrides,
  }
}

export function makeProduct(
  status: ProductResult['status'],
  overrides: Partial<ProductResult> = {},
): Product {
  return {
    id: `prd_${status}`,
    workspaceId: 'ws_test',
    sku: `SKU-${status}`,
    label: `Product ${status}`,
    classification: {
      status,
      reasons: [{ code: 'exactMatch', params: { cn: '1806' } }],
      matched: {
        cn: '1806',
        label: { fr: 'Chocolat', en: 'Chocolate' },
        status: 'in_scope',
        partial: false,
        effectiveFrom: '2024-12-30',
      },
      referenceDate: '2026-12-06',
      rulePackVersion: 'test',
      computedAt: '2026-12-06T00:00:00.000Z',
      ...overrides,
    },
    createdAt: '2026-12-06T00:00:00.000Z',
  }
}

export const roles: Role[] = [
  'operator',
  'operator_simplified',
  'downstream_operator',
  'trader',
  'out_of_scope',
  'to_verify',
]
