import { z } from 'zod'

const localized = z.object({ fr: z.string(), en: z.string() })
const commodity = z.enum(['cattle', 'cocoa', 'coffee', 'oil_palm', 'rubber', 'soy', 'wood'])
const role = z.enum([
  'operator',
  'operator_simplified',
  'downstream_operator',
  'trader',
  'out_of_scope',
  'to_verify',
])

export const annexEntrySchema = z.object({
  cn: z.string().min(1),
  level: z.enum(['chapter', 'heading', 'subheading', 'cn8']),
  partial: z.boolean().optional(),
  commodity,
  label: localized,
  status: z.enum(['in_scope', 'removed', 'added']),
  effectiveFrom: z.string(),
  effectiveTo: z.string().optional(),
  exemptionHints: z
    .array(z.enum(['waste', 'second_hand', 'packaging', 'samples', 'medicinal']))
    .optional(),
  source: z.string(),
  verified: z.boolean(),
})

export const annexFileSchema = z.object({
  version: z.string(),
  source: z.string(),
  retrievedAt: z.string(),
  verified: z.boolean(),
  todo: z.string().optional(),
  notes: z.array(z.object({ id: z.string(), en: z.string(), fr: z.string() })).optional(),
  entries: z.array(annexEntrySchema),
})

export const citationsFileSchema = z.object({
  version: z.string(),
  retrievedAt: z.string(),
  citations: z.array(
    z.object({
      id: z.string(),
      instrument: z.string(),
      article: localized,
      via: z.string().optional(),
      extract: z.string().min(1),
      extractLang: z.enum(['fr', 'en']),
      url: z.string().url(),
      localFile: z.string(),
      retrievedAt: z.string(),
      verified: z.boolean(),
      todo: z.string().optional(),
    }),
  ),
})

export const signalsFileSchema = z.object({
  version: z.string(),
  source: z.string(),
  retrievedAt: z.string(),
  verified: z.boolean(),
  todo: z.string().optional(),
  signals: z.array(
    z.object({
      id: z.string(),
      commodity,
      terms: z.array(z.string()),
      note: localized,
    }),
  ),
})

export const countryRiskSchema = z.object({
  version: z.string(),
  source: z.string(),
  retrievedAt: z.string(),
  verified: z.boolean(),
  todo: z.string().optional(),
  low: z.array(z.string()),
  high: z.array(z.string()),
  subnational: z.array(
    z.object({ country: z.string(), region: z.string(), level: z.enum(['low', 'high']) }),
  ),
})

export const smeThresholdsSchema = z.object({
  version: z.string(),
  source: z.string(),
  retrievedAt: z.string(),
  verified: z.boolean(),
  todo: z.string().optional(),
  currency: z.string(),
  categories: z.object({
    micro: z.object({
      employeesMax: z.number().nullable(),
      turnoverMax: z.number().nullable(),
      balanceSheetMax: z.number().nullable(),
    }),
    small: z.object({
      employeesMax: z.number().nullable(),
      turnoverMax: z.number().nullable(),
      balanceSheetMax: z.number().nullable(),
    }),
    medium: z.object({
      employeesMax: z.number().nullable(),
      turnoverMax: z.number().nullable(),
      balanceSheetMax: z.number().nullable(),
    }),
    large: z.object({
      employeesMax: z.number().nullable(),
      turnoverMax: z.number().nullable(),
      balanceSheetMax: z.number().nullable(),
    }),
  }),
})

export const legalSourcesSchema = z.object({
  version: z.string(),
  retrievedAt: z.string(),
  sources: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      url: z.string(),
      retrievedAt: z.string(),
      verified: z.boolean(),
      todo: z.string().optional(),
    }),
  ),
})

export const obligationsFileSchema = z.object({
  version: z.string(),
  source: z.string(),
  verified: z.boolean(),
  todo: z.string().optional(),
  obligations: z.array(
    z.object({
      id: z.string(),
      label: localized,
      description: localized,
      appliesTo: z.array(role),
      condition: z.enum(['non_pme', 'first_downstream']).nullable(),
      legalRef: z.object({ label: z.string(), ref: z.string(), verified: z.boolean() }),
      citations: z.array(z.string()).default([]),
      deliverables: z.array(localized).default([]),
    }),
  ),
})

const ruleCondition = z.object({
  field: z.string(),
  op: z.enum(['eq', 'ne', 'in', 'notIn']),
  value: z.union([z.string(), z.array(z.string()), z.boolean()]),
})

export const rulesFileSchema = z.object({
  version: z.string(),
  effectiveFrom: z.string(),
  source: z.string(),
  verified: z.boolean(),
  todo: z.string().optional(),
  legalRefs: z.array(z.object({ label: z.string(), ref: z.string(), verified: z.boolean() })),
  rules: z.array(
    z.object({
      id: z.string(),
      when: z.object({ all: z.array(ruleCondition).optional(), any: z.array(ruleCondition).optional() }),
      then: z.object({
        role,
        warnings: z.array(z.string()).optional(),
        warningsIf: ruleCondition
          .extend({ warning: z.string() })
          .optional(),
      }),
    }),
  ),
  postProcessing: z.array(z.string()),
})

export const datesFileSchema = z.object({
  version: z.string(),
  source: z.string(),
  verified: z.boolean(),
  default: z.string(),
  deferred: z.string(),
  addedProducts: z.string(),
  eutrEnd: z.string(),
  eutrAnnex: z
    .object({
      verified: z.boolean(),
      source: z.string(),
      retrievedAt: z.string().optional(),
      cnPrefixes: z.array(z.string()),
      caveats: z.array(z.string()).optional(),
      notCovered: z.array(z.string()).optional(),
    })
    .optional(),
  eutrProxy: z.object({ verified: z.boolean(), todo: z.string().optional() }).optional(),
  transition: z
    .object({ source: z.string(), producedBefore: z.string(), placedFrom: z.string(), art3From: z.string() })
    .optional(),
  notes: localized,
})

export const referenceFormatSchema = z.object({
  version: z.string(),
  verified: z.boolean(),
  pattern: z.string(),
  description: localized,
})

export const entitySchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  legalName: z.string().min(1),
  establishment: z.enum(['eu', 'non_eu']),
  hasEuRepresentative: z.boolean().optional(),
  size: z.enum(['micro', 'small', 'medium', 'large']),
  eori: z.string().optional(),
  country: z.string().min(2).max(3),
  isNaturalPerson: z.boolean().optional(),
  establishedSmeBy31122024: z.enum(['yes', 'no', 'unknown']).optional(),
})

export const flowSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  entityId: z.string(),
  label: z.string().optional(),
  activity: z.enum([
    'first_placing',
    'export_first',
    'downstream_processing',
    'trading',
    'primary_production',
  ]),
  commodity,
  originCountries: z.array(z.string()),
  productIds: z.array(z.string()),
  supplierUpstreamOperator: z.enum(['yes', 'no', 'unknown']),
  producesOwnCommodity: z.enum(['yes', 'no', 'unknown']),
  exportProductAlreadyCovered: z.enum(['yes', 'no', 'unknown']).optional(),
  supplierKnownOperatorWithoutReference: z.enum(['yes', 'no', 'unknown']).optional(),
  timberProducedBefore29062023: z.enum(['yes', 'no', 'unknown']).optional(),
  timberPlacedPeriod: z
    .enum(['before_2026_12_30', 'from_2026_12_30_to_2029', 'from_2029_12_31', 'unknown'])
    .optional(),
  productStatus: z.enum(['in_scope', 'out_of_scope', 'to_verify']).optional(),
  createdAt: z.string(),
})

export const workspaceBundleSchema = z.object({
  format: z.literal('eudr-compass/workspace@1'),
  exportedAt: z.string(),
  disclaimer: z.string().optional(),
  workspace: z.object({
    id: z.string(),
    name: z.string(),
    clientName: z.string().optional(),
    createdAt: z.string(),
  }),
  entities: z.array(entitySchema),
  flows: z.array(flowSchema),
  products: z.array(
    z.object({
      id: z.string(),
      workspaceId: z.string(),
      sku: z.string(),
      label: z.string(),
      cn: z.string().optional(),
      classification: z.any().optional(),
      createdAt: z.string(),
    }),
  ),
  partners: z.array(
    z.object({
      id: z.string(),
      workspaceId: z.string(),
      kind: z.enum(['supplier', 'customer']),
      name: z.string(),
      address: z.string(),
      email: z.string().optional(),
      country: z.string(),
      role: z.string().optional(),
    }),
  ),
  lots: z.array(
    z.object({
      id: z.string(),
      workspaceId: z.string(),
      productId: z.string(),
      supplierId: z.string().optional(),
      customerId: z.string().optional(),
      quantity: z.number(),
      unit: z.enum(['kg', 't', 'pcs']),
      receivedAt: z.string().optional(),
      reference: z.string().optional(),
    }),
  ),
  references: z.array(
    z.object({
      id: z.string(),
      workspaceId: z.string(),
      lotId: z.string(),
      kind: z.enum(['dds_reference', 'simplified_declaration_identifier']),
      reference: z.string(),
      verificationNumber: z.string().optional(),
      receivedAt: z.string(),
      source: z.string().optional(),
      note: z.string().optional(),
    }),
  ),
  decisions: z.array(z.any()),
  boms: z
    .array(
      z.object({
        id: z.string(),
        workspaceId: z.string(),
        sku: z.string(),
        lines: z.array(z.object({ ingredient: z.string(), percent: z.string(), signals: z.array(z.string()) })),
      }),
    )
    .optional(),
  audit: z.array(
    z.object({
      id: z.string(),
      workspaceId: z.string(),
      ts: z.string(),
      actor: z.string(),
      action: z.string(),
      payload: z.any(),
      prevHash: z.string(),
      hash: z.string(),
    }),
  ),
})
