/// <reference lib="webworker" />
import Papa from 'papaparse'

interface Request {
  id: number
  file: File
}

self.onmessage = (event: MessageEvent<Request>) => {
  const { id, file } = event.data
  Papa.parse<Record<string, string>>(file, {
    header: true,
    skipEmptyLines: 'greedy',
    comments: '#',
    complete: (results) => {
      const rows = results.data.filter((row) =>
        Object.values(row).some((value) => (value ?? '').trim() !== ''),
      )
      self.postMessage({
        id,
        rows,
        errors: results.errors.map((e) => e.message),
      })
    },
    error: (error) => {
      self.postMessage({ id, error: String(error) })
    },
  })
}
