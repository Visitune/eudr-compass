export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function downloadText(filename: string, text: string, mime = 'text/plain;charset=utf-8'): void {
  downloadBlob(filename, new Blob([text], { type: mime }))
}

export function downloadJson(filename: string, value: unknown): void {
  downloadText(filename, JSON.stringify(value, null, 2), 'application/json;charset=utf-8')
}

function escapeCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value)
  // Spreadsheet formula injection: neutralise text cells that start like a formula.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
  if (/[",\n\r;]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

/** CSV with UTF-8 BOM so Excel opens it correctly. A leading `#` note is ignored on re-import. */
export function toCsv(headers: string[], rows: unknown[][], note?: string): string {
  const lines = [headers.map(escapeCell).join(';')]
  for (const row of rows) lines.push(row.map(escapeCell).join(';'))
  const body = lines.join('\r\n')
  return `\uFEFF${note ? `# ${note}\r\n${body}` : body}`
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: unknown[][],
  note?: string,
): void {
  downloadBlob(filename, new Blob([toCsv(headers, rows, note)], { type: 'text/csv;charset=utf-8' }))
}
