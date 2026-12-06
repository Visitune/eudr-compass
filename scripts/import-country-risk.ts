/**
 * Imports the country risk classification (Article 29) from a CSV.
 * No network access: the list comes from Implementing Regulation (EU) 2025/1093
 * and must be transcribed and reviewed by a human.
 *
 * Usage:
 *   npm run import-country-risk -- <input.csv> [--source "…"] [--date 2026-12-06] [--verified]
 *
 * Expected columns: country;level[;region]
 *   level ∈ low|high (any other value is rejected)
 *   region is optional and only used for subnational classifications.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { countryRiskSchema } from '../src/data/schemas'
import type { SubnationalRisk } from '../src/domain/types'

const args = process.argv.slice(2)
const input = args.find((arg) => !arg.startsWith('--'))
if (!input) {
  console.error(
    'Usage : npm run import-country-risk -- <fichier.csv> [--source "…"] [--date AAAA-MM-JJ] [--verified]',
  )
  process.exit(1)
}

function option(name: string, fallback?: string): string | undefined {
  const value = args.indexOf(`--${name}`)
  return value >= 0 ? args[value + 1] : fallback
}

const source =
  option('source') ?? "Règlement d'exécution (UE) 2025/1093 (article 29 du règlement (UE) 2023/1115)"
const retrievedAt = option('date') ?? new Date().toISOString().slice(0, 10)
const verified = args.includes('--verified')

const lines = readFileSync(input, 'utf8')
  .replace(/^\uFEFF/, '')
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter(Boolean)

if (lines.length < 2) {
  console.error('CSV vide ou sans ligne de données.')
  process.exit(1)
}

const separator = lines[0].includes(';') ? ';' : ','
const header = lines[0].split(separator).map((cell) => cell.trim().toLowerCase())
const countryIndex = header.indexOf('country')
const levelIndex = header.indexOf('level')
const regionIndex = header.indexOf('region')

if (countryIndex === -1 || levelIndex === -1) {
  console.error('Colonnes requises : country et level.')
  process.exit(1)
}

const low = new Set<string>()
const high = new Set<string>()
const subnational: SubnationalRisk[] = []
const errors: string[] = []

lines.slice(1).forEach((line, lineIndex) => {
  const cells = line.split(separator).map((cell) => cell.trim())
  const country = (cells[countryIndex] ?? '').toUpperCase()
  const level = (cells[levelIndex] ?? '').toLowerCase()
  const region = regionIndex >= 0 ? cells[regionIndex] : ''
  if (!/^[A-Z]{2}$/.test(country)) {
    errors.push(`ligne ${lineIndex + 2} : code pays invalide « ${country} »`)
    return
  }
  if (level !== 'low' && level !== 'high') {
    errors.push(`ligne ${lineIndex + 2} : niveau invalide « ${level} » (attendu low ou high)`)
    return
  }
  if (region) {
    subnational.push({ country, region, level })
    return
  }
  if (level === 'low') low.add(country)
  else high.add(country)
})

if (errors.length > 0) {
  console.error(errors.join('\n'))
  process.exit(1)
}

const overlap = [...low].filter((code) => high.has(code))
if (overlap.length > 0) {
  console.error(`Pays classés à la fois faible et élevé : ${overlap.join(', ')}`)
  process.exit(1)
}

const file = {
  version: retrievedAt,
  source,
  retrievedAt,
  verified,
  todo: verified
    ? undefined
    : "Liste importée à relire : vérifier la date de version et l'absence de classement infranational oublié.",
  low: [...low].sort(),
  high: [...high].sort(),
  subnational,
}

const parsed = countryRiskSchema.safeParse(file)
if (!parsed.success) {
  console.error('Le fichier produit ne respecte pas le schéma :')
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join('.')} : ${issue.message}`)
  }
  process.exit(1)
}

const target = join(process.cwd(), 'data/legal/country-risk.json')
writeFileSync(target, `${JSON.stringify(parsed.data, null, 2)}\n`, 'utf8')
console.log(
  `${low.size} pays à faible risque, ${high.size} à risque élevé, ${subnational.length} zone(s) infranationale(s) → ${target}`,
)
