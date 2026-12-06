import type {
  AnnexIEntry,
  LegalData,
  ProductResult,
  ProductStatus,
  Signal,
} from '@/domain/types'

/** Fold accents and lower-case for label matching. */
export function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function normalizeCn(cn: string): string {
  return cn.replace(/\D/g, '')
}

export function signalMatches(label: string, signals: Signal[]): Signal[] {
  const haystack = fold(label)
  if (!haystack.trim()) return []
  const found: Signal[] = []
  for (const signal of signals) {
    if (signal.terms.some((term) => haystack.includes(fold(term)))) found.push(signal)
  }
  return found
}

function isActive(entry: AnnexIEntry, referenceDate: string): boolean {
  const from = entry.effectiveFrom.slice(0, 10)
  /* A removal is permanent: never let an accidental `effectiveTo` revive the entry. */
  if (entry.status === 'removed') return from <= referenceDate
  const to = entry.effectiveTo?.slice(0, 10)
  return from <= referenceDate && (!to || referenceDate < to)
}

function entryDigits(entry: AnnexIEntry): string {
  return normalizeCn(entry.cn)
}

function toResult(
  status: ProductStatus,
  reason: ProductResult['reasons'][number],
  matched: ProductResult['matched'],
  referenceDate: string,
  version: string,
): ProductResult {
  return {
    status,
    reasons: [reason],
    matched,
    referenceDate,
    rulePackVersion: version,
    computedAt: new Date().toISOString(),
  }
}

function matchedView(entry: AnnexIEntry): NonNullable<ProductResult['matched']> {
  return {
    cn: entry.cn,
    label: entry.label,
    status: entry.status,
    partial: entry.partial === true,
    effectiveFrom: entry.effectiveFrom,
  }
}

/**
 * Deterministic classification, rules 1-9 of the PRD (§6.3).
 * Never returns out_of_scope without a valid CN code.
 */
export function classifyProduct(
  input: { sku?: string; label?: string; cn?: string },
  data: LegalData,
  referenceDate = new Date().toISOString().slice(0, 10),
): ProductResult {
  const packVersion = `annex:${data.annexI.length}`
  const code = normalizeCn(input.cn ?? '')
  const label = input.label ?? ''

  /* Rule 1 — invalid code */
  if (input.cn && input.cn.trim() !== '' && ![4, 6, 8, 10].includes(code.length)) {
    return toResult('to_verify', { code: 'invalidCode', params: { cn: input.cn } }, null, referenceDate, packVersion)
  }

  const signals = signalMatches(label, data.signals)
  const signalReason: ProductResult['reasons'][number] = {
    code: 'signal',
    params: { signals: signals.map((s) => s.id).join(', ') },
  }

  /* Rules 8-9 — no code */
  if (!code) {
    if (signals.length > 0) return toResult('to_verify', signalReason, null, referenceDate, packVersion)
    return toResult('to_verify', { code: 'codeRequired' }, null, referenceDate, packVersion)
  }

  /* Rule 2 — removed entry (exact or prefix of the code) */
  const prefixCandidates = data.annexI
    .filter((e) => {
      const d = entryDigits(e)
      return d.length > 0 && code.startsWith(d)
    })
    .sort((a, b) => entryDigits(b).length - entryDigits(a).length)

  const active = prefixCandidates.filter((e) => isActive(e, referenceDate))
  const removed = active.find((e) => e.status === 'removed')
  if (removed) {
    return toResult(
      'out_of_scope',
      { code: 'removed', params: { cn: removed.cn, source: removed.source } },
      matchedView(removed),
      referenceDate,
      packVersion,
    )
  }

  /* Rule 3 — exact/prefix entry in force */
  const inForce = active.find((e) => e.status !== 'removed')
  if (inForce) {
    if (inForce.partial === true) {
      return toResult(
        'to_verify',
        { code: 'partial', params: { cn: inForce.cn } },
        matchedView(inForce),
        referenceDate,
        packVersion,
      )
    }
    if (inForce.exemptionHints && inForce.exemptionHints.length > 0) {
      return toResult(
        'to_verify',
        { code: 'exemption', params: { hints: inForce.exemptionHints.join(', ') } },
        matchedView(inForce),
        referenceDate,
        packVersion,
      )
    }
    return toResult(
      'in_scope',
      { code: 'exactMatch', params: { cn: inForce.cn } },
      matchedView(inForce),
      referenceDate,
      packVersion,
    )
  }

  /* Rule 4 — added but not yet in force */
  const added = prefixCandidates.find((e) => e.status === 'added')
  if (added) {
    /* A partial ("ex") addition can never be concluded out of scope. */
    if (added.partial === true) {
      return toResult(
        'to_verify',
        {
          code: 'addedPartial',
          params: { cn: added.cn, date: added.effectiveFrom.slice(0, 10) },
        },
        matchedView(added),
        referenceDate,
        packVersion,
      )
    }
    return toResult(
      'out_of_scope',
      { code: 'addedNotYetInForce', params: { cn: added.cn, date: added.effectiveFrom.slice(0, 10) } },
      matchedView(added),
      referenceDate,
      packVersion,
    )
  }

  /* Rule 5 — the position or chapter contains entries but not this code */
  const position4 = code.slice(0, 4)
  const chapter2 = code.slice(0, 2)
  const container = data.annexI.find((e) => {
    const d = entryDigits(e)
    return d.length >= 2 && (position4.startsWith(d) || chapter2 === d.slice(0, 2)) && d !== code
  })

  /* Rule 6 — no entry, no signal */
  if (!container && signals.length === 0) {
    return toResult('out_of_scope', { code: 'noEntry', params: { cn: input.cn ?? '' } }, null, referenceDate, packVersion)
  }

  /* Rule 7 — no entry, signal */
  if (!container && signals.length > 0) {
    return toResult('to_verify', signalReason, null, referenceDate, packVersion)
  }

  return toResult(
    'to_verify',
    { code: 'positionHasEntries', params: { cn: input.cn ?? '' } },
    null,
    referenceDate,
    packVersion,
  )
}

export function deriveFlowProductStatus(statuses: ProductStatus[]): ProductStatus {
  if (statuses.length === 0) return 'to_verify'
  if (statuses.some((s) => s === 'in_scope')) return 'in_scope'
  if (statuses.every((s) => s === 'out_of_scope')) return 'out_of_scope'
  return 'to_verify'
}
