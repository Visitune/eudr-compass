import { CnSearch } from '@/components/CnSearch'
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { legalData } from '@/data'
import { classifyProduct, signalMatches } from '@/engine/classify'
import { useWorkspaceData } from '@/hooks/useWorkspaceData'
import { useAppStore } from '@/store/appStore'
import { clearBoms, deleteProduct, saveBoms, saveProduct, saveProducts } from '@/db/repositories'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import { nowIso, uid } from '@/utils/id'
import { downloadCsv } from '@/utils/download'
import { parseCsvFile } from '@/utils/csv'
import type { Product, ProductResult, ProductStatus } from '@/domain/types'
import { StatusBadge } from '@/components/Badges'
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Table,
} from '@/components/ui'

interface BomGroup {
  sku: string
  productLabel?: string
  lines: { ingredient: string; percent: string; signals: string[] }[]
}

export function ProductsPage() {
  const { t, i18n } = useTranslation()
  const workspaceId = useAppStore((s) => s.currentWorkspaceId)
  const { products } = useWorkspaceData(workspaceId)
  const [referenceDate, setReferenceDate] = useState(new Date().toISOString().slice(0, 10))
  const [form, setForm] = useState({ sku: '', label: '', cn: '' })
  const [preview, setPreview] = useState<ProductResult | null>(null)
  const [filter, setFilter] = useState<'all' | ProductStatus>('all')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [importing, setImporting] = useState(false)
  const bom: BomGroup[] =
    useLiveQuery(() => (workspaceId ? db.boms.where('workspaceId').equals(workspaceId).toArray() : []), [workspaceId], []) ?? []
  const csvRef = useRef<HTMLInputElement>(null)
  const bomRef = useRef<HTMLInputElement>(null)

  const filtered = useMemo(
    () =>
      products
        .filter((product) => (filter === 'all' ? true : product.classification?.status === filter))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [products, filter],
  )

  if (!workspaceId) return null

  function classify() {
    if (!form.label.trim() && !form.cn.trim()) {
      setError(t('common.requiredField'))
      return
    }
    setError('')
    setPreview(
      classifyProduct({ sku: form.sku, label: form.label, cn: form.cn }, legalData, referenceDate),
    )
    setMessage('')
  }

  async function addProduct() {
    if (!preview) return
    const product: Product = {
      id: uid('prd'),
      workspaceId: workspaceId!,
      sku: form.sku.trim() || uid('sku'),
      label: form.label.trim() || form.cn.trim(),
      cn: form.cn.trim() || undefined,
      classification: preview,
      createdAt: nowIso(),
    }
    await saveProduct(product)
    setPreview(null)
    setForm({ sku: '', label: '', cn: '' })
    setMessage(t('common.saved'))
  }

  async function handleCsv(file: File) {
    setImporting(true)
    setError('')
    try {
      const parsed = await parseCsvFile(file)
      const rows = parsed.rows
        .map((row) => {
          const lower: Record<string, string> = {}
          for (const [key, value] of Object.entries(row)) lower[key.toLowerCase().trim()] = value
          return {
            sku: (lower.sku ?? lower.reference ?? '').trim(),
            label: (lower.label ?? lower.name ?? '').trim(),
            cn: (lower.cn ?? lower['code nc'] ?? lower.code ?? '').trim(),
          }
        })
        .filter((row) => row.label || row.sku || row.cn)

      const imported: Product[] = rows.map((row) => ({
        id: uid('prd'),
        workspaceId: workspaceId!,
        sku: row.sku || uid('sku'),
        label: row.label || row.cn,
        cn: row.cn || undefined,
        classification: classifyProduct(row, legalData, referenceDate),
        createdAt: nowIso(),
      }))
      await saveProducts(imported, workspaceId!)
      setMessage(t('products.imported', { count: imported.length }))
      if (parsed.errors.length > 0) setError(parsed.errors.slice(0, 3).join(' · '))
    } catch (caught) {
      setError(t('products.importError', { message: caught instanceof Error ? caught.message : String(caught) }))
    } finally {
      setImporting(false)
      if (csvRef.current) csvRef.current.value = ''
    }
  }

  async function handleBom(file: File) {
    setError('')
    try {
      const parsed = await parseCsvFile(file)
      const groups = new Map<string, BomGroup>()
      for (const row of parsed.rows) {
        const lower: Record<string, string> = {}
        for (const [key, value] of Object.entries(row)) lower[key.toLowerCase().trim()] = value
        const sku = (lower.product_sku ?? lower.sku ?? '').trim()
        const ingredient = (lower.ingredient ?? lower.label ?? '').trim()
        if (!sku || !ingredient) continue
        const percent = (lower.percent ?? lower['%'] ?? '').trim()
        const signals = signalMatches(ingredient, legalData.signals).map((signal) => signal.id)
        if (!groups.has(sku)) groups.set(sku, { sku, lines: [] })
        groups.get(sku)!.lines.push({ ingredient, percent, signals })
      }
      if (workspaceId) await saveBoms(workspaceId, [...groups.values()])
    } catch (caught) {
      setError(t('products.importError', { message: caught instanceof Error ? caught.message : String(caught) }))
    } finally {
      if (bomRef.current) bomRef.current.value = ''
    }
  }

  function exportProducts() {
    downloadCsv(
      'products.csv',
      ['sku', 'label', 'cn', 'status', 'matched_cn'],
      filtered.map((product) => [
        product.sku,
        product.label,
        product.cn ?? '',
        product.classification?.status ?? '',
        product.classification?.matched?.cn ?? '',
      ]),
      t('app.disclaimer'),
    )
  }

  async function removeProduct(product: Product) {
    if (!window.confirm(t('products.deleteConfirm'))) return
    await deleteProduct(product.id, product.workspaceId)
  }

  function reasonText(result: ProductResult): string {
    return result.reasons
      .map((reason) => t(`reason.${reason.code}`, { ...(reason.params ?? {}), defaultValue: reason.code }))
      .join(' ')
  }

  return (
    <div>
      <PageHeader
        title={t('products.title')}
        subtitle={t('products.intro')}
        actions={
          <Button variant="secondary" onClick={exportProducts} disabled={filtered.length === 0}>
            {t('products.exportCsv')}
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-1 text-lg font-semibold text-slate-900">{t('products.searchTitle')}</h2>
          <p className="mb-4 text-sm text-slate-600">{t('products.searchHelp')}</p>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t('products.sku')} htmlFor="product-sku">
              <Input
                id="product-sku"
                value={form.sku}
                onChange={(event) => setForm({ ...form, sku: event.target.value })}
              />
            </Field>
            <Field label={t('products.label')} htmlFor="product-label" required>
              <Input
                id="product-label"
                value={form.label}
                onChange={(event) => setForm({ ...form, label: event.target.value })}
              />
            </Field>
            <Field label={t('cnSearch.label')} htmlFor="product-cnsearch" help={t('cnSearch.help')}>
              <CnSearch
                id="product-cnsearch"
                onPick={(entry) =>
                  setForm((previous) => ({
                    ...previous,
                    cn: entry.cn.replace(/^ex\s+/, ''),
                    label: previous.label || (i18n.language.startsWith('en') ? entry.label.en : entry.label.fr),
                  }))
                }
              />
            </Field>
            <Field label={t('products.cn')} htmlFor="product-cn">
              <Input
                id="product-cn"
                value={form.cn}
                placeholder="1806"
                onChange={(event) => setForm({ ...form, cn: event.target.value })}
              />
            </Field>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label={t('products.referenceDate')} htmlFor="product-date" help={t('products.referenceDateHelp')}>
              <Input
                id="product-date"
                type="date"
                value={referenceDate}
                onChange={(event) => setReferenceDate(event.target.value)}
              />
            </Field>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="primary" onClick={classify}>
              {t('products.classify')}
            </Button>
            {preview ? <Button onClick={addProduct}>{t('common.add')}</Button> : null}
          </div>

          {error ? (
            <Alert tone="red" className="mt-3">
              {error}
            </Alert>
          ) : null}
          {message ? (
            <Alert tone="green" className="mt-3">
              {message}
            </Alert>
          ) : null}

          {preview ? (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">{t('products.result')}</h3>
                <StatusBadge status={preview.status} />
              </div>
              <p className="text-sm text-slate-700">{reasonText(preview)}</p>
              {preview.matched ? (
                <p className="mt-2 text-xs text-slate-500">
                  {t('products.matched')} : {preview.matched.cn} ·{' '}
                  {i18n.language.startsWith('en') ? preview.matched.label.en : preview.matched.label.fr}
                  {preview.matched.partial ? ` · ${t('products.partial')}` : ''} · {t('sources.productSource')}
                </p>
              ) : null}
              <p className="mt-2 text-xs text-slate-500">
                {t('products.cutoffNotice')} {t('products.rulesVersion')} : {preview.rulePackVersion}
              </p>
            </div>
          ) : null}
        </Card>

        <div className="space-y-4">
          <Card>
            <h2 className="mb-1 text-lg font-semibold text-slate-900">{t('products.importTitle')}</h2>
            <p className="mb-3 text-sm text-slate-600">{t('products.importHelp')}</p>
            <input
              ref={csvRef}
              type="file"
              accept=".csv,text/csv"
              className="block w-full text-sm"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void handleCsv(file)
              }}
            />
            {importing ? <p className="mt-2 text-xs text-slate-500">{t('products.importing')}</p> : null}
          </Card>

          <Card>
            <h2 className="mb-1 text-lg font-semibold text-slate-900">{t('products.bomTitle')}</h2>
            <p className="mb-3 text-sm text-slate-600">{t('products.bomHelp')}</p>
            <input
              ref={bomRef}
              type="file"
              accept=".csv,text/csv"
              className="block w-full text-sm"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void handleBom(file)
              }}
            />
            <p className="mt-2 text-xs text-slate-500">
              {t('wizard.resultDisclaimer')}
            </p>
          </Card>
        </div>
      </div>

      <div className="mt-6">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">{t('products.tableTitle')}</h2>
          <div className="flex items-end gap-2">
            <Field label={t('products.filter')} htmlFor="product-filter">
              <Select
                id="product-filter"
                value={filter}
                onChange={(event) => setFilter(event.target.value as 'all' | ProductStatus)}
              >
                <option value="all">{t('common.all')}</option>
                <option value="in_scope">{t('status.in_scope')}</option>
                <option value="out_of_scope">{t('status.out_of_scope')}</option>
                <option value="to_verify">{t('status.to_verify')}</option>
              </Select>
            </Field>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState title={t('products.empty')} />
        ) : (
          <Table
            caption={t('products.tableTitle')}
            head={[
              t('products.sku'),
              t('products.label'),
              t('products.cn'),
              t('common.status'),
              t('products.matched'),
              t('common.actions'),
            ]}
          >
            {filtered.map((product) => (
              <tr key={product.id} className="align-top">
                <td className="px-4 py-3 font-mono text-xs text-slate-600">{product.sku}</td>
                <td className="px-4 py-3 text-slate-900">{product.label}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-600">{product.cn ?? '—'}</td>
                <td className="px-4 py-3">
                  {product.classification ? <StatusBadge status={product.classification.status} /> : '—'}
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {product.classification?.matched?.cn ?? t('products.matchedNone')}
                </td>
                <td className="px-4 py-3">
                  <Button
                    variant="ghost"
                    className="px-2 py-1 text-red-700"
                    onClick={() => removeProduct(product)}
                  >
                    {t('common.delete')}
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </div>

      {bom.length > 0 ? (
        <div className="mt-8">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">{t('products.bomResult')}</h2>
            <Button
              onClick={() => {
                if (workspaceId && window.confirm(t('products.bomClearConfirm'))) void clearBoms(workspaceId)
              }}
            >
              {t('products.bomClear')}
            </Button>
          </div>
          <p className="mb-3 text-sm text-slate-600">{t('products.bomHelp')}</p>
          <div className="space-y-3">
            {bom.map((group) => (
              <Card key={group.sku}>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">{group.sku}</h3>
                  <span className="text-xs text-slate-500">
                    {t('products.bomSignalsFound', {
                      count: group.lines.filter((line) => line.signals.length > 0).length,
                    })}
                  </span>
                </div>
                <ul className="space-y-1 text-sm">
                  {group.lines.map((line, index) => (
                    <li key={`${group.sku}-${index}`} className="flex flex-wrap items-center gap-2">
                      <span className="text-slate-800">{line.ingredient}</span>
                      {line.percent ? <span className="text-xs text-slate-500">{line.percent}%</span> : null}
                      {line.signals.length > 0 ? (
                        <span className="rounded bg-amber-50 px-2 py-0.5 text-xs text-amber-800">
                          {line.signals.map((id) => t(`commodity.${legalData.signals.find((s) => s.id === id)?.commodity ?? 'cocoa'}`)).join(', ')}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">{t('products.bomNoSignal')}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
