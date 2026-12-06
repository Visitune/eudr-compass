/**
 * Imports Annex I from a CSV exported by a human from the consolidated EUR-Lex text.
 * No network access: the CSV must be produced and reviewed manually.
 *
 * Usage:
 *   npm run import-annex-i -- <input.csv> [--source "…"] [--date 2026-12-06] [--verified]
 *
 * Expected columns (header row, `;` or `,` separated, UTF-8):
 *   cn;level;commodity;label_fr;label_en;status;effectiveFrom;effectiveTo;partial;exemptionHints;source
 *
 * level ∈ chapter|heading|subheading|cn8 ; status ∈ in_scope|removed|added
 * partial ∈ true/false (default false) ; exemptionHints separated by |
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { annexFileSchema } from '../src/data/schemas'
import type { AnnexIEntry } from '../src/domain/types'

const args = process.argv.slice(2)
const input = args.find((arg) => !arg.startsWith('--'))
if (!input) {
  console.error('Usage : npm run import-annex-i -- <fichier.csv> [--source "…"] [--date AAAA-MM-JJ] [--verified]')
  process.exit(1)
}

function option(name: string, fallback?: string): string | undefined {
  const index = args.indexOf(`--${name}`)
  return index >= 0 ? args[index + 1] : fallback
}

const source =
  option('source') ??
  'Règlement (UE) 2023/1115, annexe I, version consolidée EUR-Lex (import manuel)'
const retrievedAt = option('date') ?? new Date().toISOString().slice(0, 10)
const verified = args.includes('--verified')

function splitLines(text: string): string[] {
  return text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim() !== '')
}

function parseLine(line: string, separator: string): string[] {
  const cells: string[] = []
  let current = ''
  let quoted = false
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"'
        index += 1
      } else {
        quoted = !quoted
      }
    } else if (char === separator && !quoted) {
      cells.push(current)
      current = ''
    } else {
      current += char
    }
  }
  cells.push(current)
  return cells.map((cell) => cell.trim())
}

const lines = splitLines(readFileSync(input, 'utf8'))
if (lines.length < 2) {
  console.error('CSV vide ou sans ligne de données.')
  process.exit(1)
}

const separator = lines[0].includes(';') ? ';' : ','
const header = parseLine(lines[0], separator)
const index = (name: string) => header.indexOf(name)
const required = ['cn', 'level', 'commodity', 'label_fr', 'label_en', 'status', 'effectiveFrom', 'source']
const missing = required.filter((name) => index(name) === -1)
if (missing.length > 0) {
  console.error(`Colonnes manquantes : ${missing.join(', ')}`)
  process.exit(1)
}

const entries: AnnexIEntry[] = []
const errors: string[] = []

lines.slice(1).forEach((line, lineIndex) => {
  const cells = parseLine(line, separator)
  const get = (name: string) => (index(name) >= 0 ? cells[index(name)] ?? '' : '')
  const hints = get('exemptionHints')
    .split('|')
    .map((value) => value.trim())
    .filter(Boolean)
  const entry = {
    cn: get('cn'),
    level: get('level'),
    commodity: get('commodity'),
    label: { fr: get('label_fr'), en: get('label_en') },
    status: get('status'),
    effectiveFrom: get('effectiveFrom'),
    effectiveTo: get('effectiveTo') || undefined,
    partial: get('partial') === 'true' ? true : undefined,
    exemptionHints: hints.length > 0 ? hints : undefined,
    source: get('source') || source,
    verified,
  }
  entries.push(entry as unknown as AnnexIEntry)
  if (!entry.cn || !entry.label.fr || !entry.effectiveFrom) {
    errors.push(`ligne ${lineIndex + 2} : cn, label_fr et effectiveFrom sont obligatoires`)
  }
})

if (errors.length > 0) {
  console.error(errors.join('\n'))
  process.exit(1)
}

const file = {
  version: retrievedAt,
  source,
  retrievedAt,
  verified,
  entries,
}

const parsed = annexFileSchema.safeParse(file)
if (!parsed.success) {
  console.error('Le fichier produit ne respecte pas le schéma :')
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join('.')} : ${issue.message}`)
  }
  process.exit(1)
}

const target = join(process.cwd(), 'data/legal/annex-i.json')
writeFileSync(target, `${JSON.stringify(parsed.data, null, 2)}\n`, 'utf8')
console.log(`${entries.length} entrée(s) importée(s) vers ${target}`)
console.log(
  verified
    ? 'Jeu marqué comme vérifié : relire l’en-tête et le CHANGELOG-rules.md.'
    : 'Jeu importé mais marqué non vérifié : relire avant utilisation en production.',
)
