import annexFile from '@data/legal/annex-i.json'
import signalsFile from '@data/legal/signals.json'
import countryRiskFile from '@data/legal/country-risk.json'
import smeThresholdsFile from '@data/legal/sme-thresholds.json'
import legalSourcesFile from '@data/legal/legal-sources.json'
import citationsFile from '@data/legal/citations.json'
import obligationsFile from '@data/rules/obligations.json'
import rulesFile from '@data/rules/qualification.json'
import datesFile from '@data/rules/dates.json'
import referenceFormatFile from '@data/rules/reference-format.json'

import {
  annexFileSchema,
  citationsFileSchema,
  countryRiskSchema,
  datesFileSchema,
  legalSourcesSchema,
  obligationsFileSchema,
  referenceFormatSchema,
  rulesFileSchema,
  signalsFileSchema,
  smeThresholdsSchema,
} from './schemas'
import type { LegalData } from '@/domain/types'

const annex = annexFileSchema.parse(annexFile)
const signals = signalsFileSchema.parse(signalsFile)
const countryRisk = countryRiskSchema.parse(countryRiskFile)
const sme = smeThresholdsSchema.parse(smeThresholdsFile)
const sources = legalSourcesSchema.parse(legalSourcesFile)
const citations = citationsFileSchema.parse(citationsFile)
const obligations = obligationsFileSchema.parse(obligationsFile)
const rules = rulesFileSchema.parse(rulesFile)
const dates = datesFileSchema.parse(datesFile)
const referenceFormat = referenceFormatSchema.parse(referenceFormatFile)

export const legalData: LegalData = {
  annexI: annex.entries,
  signals: signals.signals,
  countryRisk,
  smeThresholds: sme,
  legalSources: sources.sources,
  citations: citations.citations,
  annexNotes: annex.notes ?? [],
  obligations: obligations.obligations,
  rules: rules as LegalData['rules'],
  dates,
  referenceFormat,
}

/** Summary of data that still needs human verification. */
export function dataHealth() {
  const items: { id: string; label: string; verified: boolean; todo?: string }[] = [
    {
      id: 'annex-i',
      label: 'Annexe I (codes NC)',
      verified: annex.verified,
      todo: annex.todo,
    },
    { id: 'signals', label: 'Dictionnaire de signaux', verified: signals.verified, todo: signals.todo },
    {
      id: 'country-risk',
      label: 'Classement des pays (art. 29)',
      verified: countryRisk.verified,
      todo: countryRisk.todo,
    },
    { id: 'sme', label: 'Seuils PME', verified: sme.verified, todo: sme.todo },
    { id: 'rules', label: 'Règles de qualification', verified: rules.verified, todo: rules.todo },
    { id: 'obligations', label: 'Catalogue d’obligations', verified: obligations.verified, todo: obligations.todo },
    {
      id: 'reference-format',
      label: 'Format des numéros de référence',
      verified: referenceFormat.verified,
      todo: 'Motif configurable, aucune valeur juridique.',
    },
    {
      id: 'dates',
      label: 'Dates d’application (art. 38)',
      verified: dates.verified,
      todo: undefined,
    },
  ]
  const unverified = items.filter((i) => !i.verified)
  const sourcesUnverified = sources.sources.filter((s) => !s.verified)
  return { items, unverified, sources: sources.sources, sourcesUnverified }
}
