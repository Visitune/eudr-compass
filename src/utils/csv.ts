import Papa from 'papaparse'

export interface ParsedCsv {
  rows: Record<string, string>[]
  errors: string[]
}

interface WorkerResponse {
  id: number
  rows?: Record<string, string>[]
  errors?: string[]
  error?: string
}

let worker: Worker | null = null
let counter = 0

function getWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null
  if (!worker) {
    try {
      worker = new Worker(new URL('../workers/csv.worker.ts', import.meta.url), { type: 'module' })
    } catch {
      worker = null
    }
  }
  return worker
}

function parseInMainThread(file: File): Promise<ParsedCsv> {
  return new Promise((resolve) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      comments: '#',
      complete: (results) => {
        resolve({
          rows: results.data.filter((row) => Object.values(row).some((v) => (v ?? '').trim() !== '')),
          errors: results.errors.map((e) => e.message),
        })
      },
      error: (error) => resolve({ rows: [], errors: [String(error)] }),
    })
  })
}

export async function parseCsvFile(file: File): Promise<ParsedCsv> {
  const w = getWorker()
  if (!w) return parseInMainThread(file)
  const id = (counter += 1)
  return new Promise<ParsedCsv>((resolve) => {
    const onMessage = (event: MessageEvent<WorkerResponse>) => {
      if (event.data.id !== id) return
      w.removeEventListener('message', onMessage)
      if (event.data.error) resolve({ rows: [], errors: [event.data.error] })
      else resolve({ rows: event.data.rows ?? [], errors: event.data.errors ?? [] })
    }
    w.addEventListener('message', onMessage)
    w.postMessage({ id, file })
  })
}
