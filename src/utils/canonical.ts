function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue)
  if (value && typeof value === 'object') {
    const input = value as Record<string, unknown>
    const output: Record<string, unknown> = {}
    for (const key of Object.keys(input).sort()) {
      if (input[key] === undefined) continue
      output[key] = sortValue(input[key])
    }
    return output
  }
  return value
}

/** Stable JSON serialization used for audit hashing. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortValue(value))
}
