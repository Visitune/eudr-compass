import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import {
  annexFileSchema,
  countryRiskSchema,
  datesFileSchema,
  legalSourcesSchema,
  obligationsFileSchema,
  referenceFormatSchema,
  rulesFileSchema,
  signalsFileSchema,
  smeThresholdsSchema,
} from '../src/data/schemas'

const root = process.cwd()
const dataDir = join(root, 'data')

interface Check {
  file: string
  schema: z.ZodTypeAny
  count?: (value: unknown) => number
  verified?: (value: unknown) => boolean
}

const checks: Check[] = [
  {
    file: 'legal/annex-i.json',
    schema: annexFileSchema,
    count: (value) => (value as { entries: unknown[] }).entries.length,
    verified: (value) => (value as { verified: boolean }).verified,
  },
  {
    file: 'legal/signals.json',
    schema: signalsFileSchema,
    count: (value) => (value as { signals: unknown[] }).signals.length,
    verified: (value) => (value as { verified: boolean }).verified,
  },
  {
    file: 'legal/country-risk.json',
    schema: countryRiskSchema,
    count: (value) => {
      const data = value as { low: unknown[]; high: unknown[] }
      return data.low.length + data.high.length
    },
    verified: (value) => (value as { verified: boolean }).verified,
  },
  {
    file: 'legal/sme-thresholds.json',
    schema: smeThresholdsSchema,
    verified: (value) => (value as { verified: boolean }).verified,
  },
  {
    file: 'legal/legal-sources.json',
    schema: legalSourcesSchema,
    count: (value) => (value as { sources: unknown[] }).sources.length,
  },
  {
    file: 'rules/qualification.json',
    schema: rulesFileSchema,
    count: (value) => (value as { rules: unknown[] }).rules.length,
    verified: (value) => (value as { verified: boolean }).verified,
  },
  {
    file: 'rules/obligations.json',
    schema: obligationsFileSchema,
    count: (value) => (value as { obligations: unknown[] }).obligations.length,
    verified: (value) => (value as { verified: boolean }).verified,
  },
  {
    file: 'rules/dates.json',
    schema: datesFileSchema,
    verified: (value) => (value as { verified: boolean }).verified,
  },
  {
    file: 'rules/reference-format.json',
    schema: referenceFormatSchema,
    verified: (value) => (value as { verified: boolean }).verified,
  },
]

let failures = 0
let unverified = 0

for (const check of checks) {
  const path = join(dataDir, check.file)
  let raw: unknown
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    failures += 1
    console.error(`✗ ${check.file} — lecture impossible : ${String(error)}`)
    continue
  }
  const result = check.schema.safeParse(raw)
  if (!result.success) {
    failures += 1
    console.error(`✗ ${check.file} — schéma invalide`)
    for (const issue of result.error.issues) {
      console.error(`    ${issue.path.join('.') || '(racine)'} : ${issue.message}`)
    }
    continue
  }
  const count = check.count ? check.count(result.data) : undefined
  const verified = check.verified ? check.verified(result.data) : undefined
  if (verified === false) unverified += 1
  const badges = [
    count === undefined ? null : `${count} entrée(s)`,
    verified === undefined ? null : verified ? 'vérifié' : 'NON vérifié',
  ]
    .filter(Boolean)
    .join(', ')
  console.log(`✓ ${check.file}${badges ? ` — ${badges}` : ''}`)
}

/* Cross-file invariants */

const annex = annexFileSchema.parse(JSON.parse(readFileSync(join(dataDir, 'legal/annex-i.json'), 'utf8')))
const rules = rulesFileSchema.parse(
  JSON.parse(readFileSync(join(dataDir, 'rules/qualification.json'), 'utf8')),
)
const obligations = obligationsFileSchema.parse(
  JSON.parse(readFileSync(join(dataDir, 'rules/obligations.json'), 'utf8')),
)
const countryRisk = countryRiskSchema.parse(
  JSON.parse(readFileSync(join(dataDir, 'legal/country-risk.json'), 'utf8')),
)

const problems: string[] = []

const ruleIds = rules.rules.map((rule) => rule.id)
if (new Set(ruleIds).size !== ruleIds.length) problems.push('identifiants de règle en double')

const obligationIds = obligations.obligations.map((obligation) => obligation.id)
if (new Set(obligationIds).size !== obligationIds.length) {
  problems.push('identifiants d’obligation en double')
}

const annexKeys = annex.entries.map((entry) => `${entry.cn}|${entry.status}|${entry.effectiveFrom}`)
if (new Set(annexKeys).size !== annexKeys.length) {
  problems.push('entrées d’annexe en double (même code, même statut, même date)')
}

for (const entry of annex.entries) {
  if (!/^[0-9\s.]*$/.test(entry.cn.replace(/^ex\s+/, ''))) {
    problems.push(`code NC non numérique : ${entry.cn}`)
  }
  if (entry.partial === true && entry.status === 'removed') {
    problems.push(`entrée partielle retirée incohérente : ${entry.cn}`)
  }
  if (entry.status === 'removed' && entry.effectiveTo) {
    problems.push(`retrait avec date de fin incohérent (un retrait est définitif) : ${entry.cn}`)
  }
}

const overlap = countryRisk.low.filter((code) => countryRisk.high.includes(code))
if (overlap.length > 0) problems.push(`pays à la fois faible et élevé : ${overlap.join(', ')}`)

if (problems.length > 0) {
  failures += problems.length
  for (const problem of problems) console.error(`✗ invariant — ${problem}`)
} else {
  console.log('✓ invariants inter-fichiers')
}

console.log(
  `\n${checks.length} fichier(s) contrôlé(s), ${unverified} jeu(x) de données non vérifié(s).`,
)
if (unverified > 0) {
  console.log(
    'Rappel : les jeux non vérifiés sont signalés dans l’interface et dans les résultats.',
  )
}

if (failures > 0) {
  console.error(`\n${failures} problème(s) détecté(s).`)
  process.exit(1)
}
console.log('Validation des données : OK')
