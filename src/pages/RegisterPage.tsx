import { CountrySelect } from '@/components/CountrySelect'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useWorkspaceData } from '@/hooks/useWorkspaceData'
import { useAppStore } from '@/store/appStore'
import {
  deleteLot,
  deletePartner,
  deleteReference,
  saveLot,
  savePartner,
  saveReference,
} from '@/db/repositories'
import { verifyWorkspaceChain, type ChainVerification } from '@/db/audit'
import { uid } from '@/utils/id'
import { formatDateTime } from '@/utils/format'
import { downloadCsv } from '@/utils/download'
import type { DdsReference, Lot, Partner } from '@/domain/types'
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
  Tabs,
  Textarea,
} from '@/components/ui'

function matches(query: string, values: (string | undefined)[]): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  return values.some((value) => (value ?? '').toLowerCase().includes(needle))
}

function FilterBox({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  const { t } = useTranslation()
  return (
    <div className="mb-3 max-w-sm">
      <Field label={t('register.filter')} htmlFor={id}>
        <Input id={id} type="search" value={value} onChange={(event) => onChange(event.target.value)} />
      </Field>
    </div>
  )
}

type TabId = 'partners' | 'lots' | 'references' | 'audit'

export function RegisterPage() {
  const { t, i18n } = useTranslation()
  const workspaceId = useAppStore((s) => s.currentWorkspaceId)
  const { products, partners, lots, references, audit } = useWorkspaceData(workspaceId)
  const [tab, setTab] = useState<TabId>('partners')
  const [message, setMessage] = useState('')
  const [chain, setChain] = useState<ChainVerification | null>(null)

  const lotsWithoutReference = useMemo(() => {
    const referenced = new Set(references.map((reference) => reference.lotId))
    return lots.filter((lot) => !referenced.has(lot.id))
  }, [lots, references])

  if (!workspaceId) return null

  function productName(id: string): string {
    return products.find((product) => product.id === id)?.label ?? id
  }
  function partnerName(id?: string): string {
    if (!id) return '—'
    return partners.find((partner) => partner.id === id)?.name ?? id
  }

  async function checkChain() {
    const result = await verifyWorkspaceChain(workspaceId!)
    setChain(result)
  }

  return (
    <div>
      <PageHeader title={t('register.title')} subtitle={t('register.intro')} />

      {message ? (
        <Alert tone="green" className="mb-4">
          {message}
        </Alert>
      ) : null}

      <Tabs
        active={tab}
        onChange={(id) => {
          setTab(id as TabId)
          setMessage('')
        }}
        tabs={[
          { id: 'partners', label: t('register.tabPartners') },
          { id: 'lots', label: t('register.tabLots') },
          { id: 'references', label: t('register.tabReferences') },
          { id: 'audit', label: t('register.tabAudit') },
        ]}
      />

      {tab === 'partners' ? (
        <PartnersSection
          workspaceId={workspaceId}
          partners={partners}
          onMessage={setMessage}
        />
      ) : null}

      {tab === 'lots' ? (
        <LotsSection
          workspaceId={workspaceId}
          products={products}
          partners={partners}
          lots={lots}
          lotsWithoutReference={lotsWithoutReference.length}
          productName={productName}
          partnerName={partnerName}
          onMessage={setMessage}
        />
      ) : null}

      {tab === 'references' ? (
        <ReferencesSection
          workspaceId={workspaceId}
          lots={lots}
          references={references}
          productName={productName}
          onMessage={setMessage}
        />
      ) : null}

      {tab === 'audit' ? (
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{t('register.auditTitle')}</h2>
              <p className="text-sm text-slate-600">{t('register.auditHelp')}</p>
            </div>
            <Button onClick={checkChain}>{t('register.auditVerify')}</Button>
          </div>

          {chain ? (
            chain.ok ? (
              <Alert tone="green" className="mb-3">
                {t('register.auditVerified', { count: chain.checked })}
              </Alert>
            ) : (
              <Alert tone="red" className="mb-3">
                {t('register.auditBroken', { id: chain.brokenAt })}
              </Alert>
            )
          ) : null}

          {audit.length === 0 ? (
            <EmptyState title={t('register.auditEmpty')} />
          ) : (
            <Table
              caption={t('register.auditTitle')}
              head={[
                t('register.auditTs'),
                t('register.auditAction'),
                t('register.auditActor'),
                t('register.auditHash'),
              ]}
            >
              {[...audit]
                .sort((a, b) => (b.seq ?? 0) - (a.seq ?? 0))
                .map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDateTime(entry.ts, i18n.language)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-900">{entry.action}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{entry.actor}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {entry.hash.slice(0, 16)}…
                    </td>
                  </tr>
                ))}
            </Table>
          )}
          <p className="mt-3 text-xs text-slate-500">{t('register.retention')}</p>
        </div>
      ) : null}
    </div>
  )
}

function PartnersSection({
  workspaceId,
  partners,
  onMessage,
}: {
  workspaceId: string
  partners: Partner[]
  onMessage: (message: string) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const blank = (): Partner => ({
    id: uid('par'),
    workspaceId,
    kind: 'supplier',
    name: '',
    address: '',
    email: '',
    country: '',
  })
  const [form, setForm] = useState<Partner>(blank)

  function toggleNew() {
    if (!open) setForm(blank())
    setOpen((value) => !value)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!form.name.trim()) {
      setError(t('common.requiredField'))
      return
    }
    await savePartner({ ...form, name: form.name.trim() })
    setForm({
      id: uid('par'),
      workspaceId,
      kind: form.kind,
      name: '',
      address: '',
      email: '',
      country: '',
    })
    setOpen(false)
    setError('')
    onMessage(t('common.saved'))
  }

  const visible = partners.filter((partner) =>
    matches(query, [partner.name, partner.country, partner.email, partner.address, partner.role]),
  )

  function startEdit(partner: Partner) {
    setForm({ ...partner })
    setError('')
    setOpen(true)
  }

  function exportCsv() {
    downloadCsv(
      `partners-${workspaceId}.csv`,
      ['kind', 'name', 'address', 'country', 'email', 'role'],
      visible.map((p) => [p.kind, p.name, p.address, p.country, p.email ?? '', p.role ?? '']),
    )
  }

  async function remove(partner: Partner) {
    if (!window.confirm(t('register.deleteConfirm'))) return
    await deletePartner(partner.id, workspaceId)
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{t('register.partnersTitle')}</h2>
          <p className="text-sm text-slate-600">{t('register.partnersHelp')}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={exportCsv} disabled={visible.length === 0}>
            {t('register.exportCsv')}
          </Button>
          <Button variant="primary" onClick={toggleNew}>
            {t('register.newPartner')}
          </Button>
        </div>
      </div>

      {open ? (
        <Card className="mb-4">
          <form className="space-y-3" onSubmit={submit}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('register.partnerKind')} htmlFor="partner-kind">
                <Select
                  id="partner-kind"
                  value={form.kind}
                  onChange={(event) =>
                    setForm({ ...form, kind: event.target.value === 'customer' ? 'customer' : 'supplier' })
                  }
                >
                  <option value="supplier">{t('register.partnerSupplier')}</option>
                  <option value="customer">{t('register.partnerCustomer')}</option>
                </Select>
              </Field>
              <Field label={t('register.partnerName')} htmlFor="partner-name" required error={error}>
                <Input
                  id="partner-name"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  required
                />
              </Field>
              <Field label={t('register.partnerAddress')} htmlFor="partner-address">
                <Input
                  id="partner-address"
                  value={form.address}
                  onChange={(event) => setForm({ ...form, address: event.target.value })}
                />
              </Field>
              <Field label={t('register.partnerCountry')} htmlFor="partner-country">
                <CountrySelect
                  id="partner-country"
                  value={form.country ? [form.country] : []}
                  onChange={(value) => setForm({ ...form, country: value[0] ?? '' })}
                />
              </Field>
              <Field label={t('register.partnerEmail')} htmlFor="partner-email">
                <Input
                  id="partner-email"
                  type="email"
                  value={form.email ?? ''}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                />
              </Field>
              <Field label={t('register.partnerRole')} htmlFor="partner-role">
                <Input
                  id="partner-role"
                  value={form.role ?? ''}
                  onChange={(event) => setForm({ ...form, role: event.target.value })}
                />
              </Field>
            </div>
            <div className="flex gap-2">
              <Button type="submit" variant="primary">
                {t('register.savePartner')}
              </Button>
              <Button onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
            </div>
          </form>
        </Card>
      ) : null}

      {partners.length > 0 ? <FilterBox id="partners-filter" value={query} onChange={setQuery} /> : null}

      {partners.length === 0 ? (
        <EmptyState title={t('register.empty')} />
      ) : visible.length === 0 ? (
        <EmptyState title={t('register.noMatch')} />
      ) : (
        <Table
          caption={t('register.partnersTitle')}
          head={[
            t('register.partnerKind'),
            t('register.partnerName'),
            t('register.partnerCountry'),
            t('register.partnerEmail'),
            t('common.actions'),
          ]}
        >
          {visible.map((partner) => (
            <tr key={partner.id}>
              <td className="px-4 py-3 text-slate-600">
                {partner.kind === 'supplier' ? t('register.partnerSupplier') : t('register.partnerCustomer')}
              </td>
              <td className="px-4 py-3 font-medium text-slate-900">{partner.name}</td>
              <td className="px-4 py-3 text-slate-600">{partner.country || '—'}</td>
              <td className="px-4 py-3 text-slate-600">{partner.email || '—'}</td>
              <td className="px-4 py-3">
                <div className="flex gap-1">
                  <Button variant="ghost" className="px-2 py-1" onClick={() => startEdit(partner)}>
                    {t('common.edit')}
                  </Button>
                  <Button variant="ghost" className="px-2 py-1 text-red-700" onClick={() => remove(partner)}>
                    {t('common.delete')}
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  )
}

function LotsSection({
  workspaceId,
  products,
  partners,
  lots,
  lotsWithoutReference,
  productName,
  partnerName,
  onMessage,
}: {
  workspaceId: string
  products: { id: string; label: string; sku: string }[]
  partners: Partner[]
  lots: Lot[]
  lotsWithoutReference: number
  productName: (id: string) => string
  partnerName: (id?: string) => string
  onMessage: (message: string) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const blank = (): Lot => ({
    id: uid('lot'),
    workspaceId,
    productId: '',
    quantity: 0,
    unit: 'kg',
    receivedAt: new Date().toISOString().slice(0, 10),
  })
  const [form, setForm] = useState<Lot>(blank)

  function toggleNew() {
    if (!open) setForm(blank())
    setOpen((value) => !value)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!form.productId || !(form.quantity > 0)) {
      setError(t('common.requiredField'))
      return
    }
    await saveLot(form)
    setForm({
      id: uid('lot'),
      workspaceId,
      productId: '',
      quantity: 0,
      unit: 'kg',
      receivedAt: new Date().toISOString().slice(0, 10),
    })
    setOpen(false)
    setError('')
    onMessage(t('common.saved'))
  }

  const visible = lots.filter((lot) =>
    matches(query, [productName(lot.productId), partnerName(lot.supplierId), partnerName(lot.customerId), lot.receivedAt]),
  )

  function startEdit(lot: Lot) {
    setForm({ ...lot })
    setError('')
    setOpen(true)
  }

  function exportCsv() {
    downloadCsv(
      `lots-${workspaceId}.csv`,
      ['product', 'supplier', 'customer', 'quantity', 'unit', 'received_at'],
      visible.map((l) => [
        productName(l.productId),
        l.supplierId ? partnerName(l.supplierId) : '',
        l.customerId ? partnerName(l.customerId) : '',
        l.quantity,
        l.unit,
        l.receivedAt ?? '',
      ]),
    )
  }

  async function remove(lot: Lot) {
    if (!window.confirm(t('register.deleteConfirm'))) return
    await deleteLot(lot.id, workspaceId)
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{t('register.lotsTitle')}</h2>
          <p className="text-sm text-slate-600">{t('register.lotsHelp')}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={exportCsv} disabled={visible.length === 0}>
            {t('register.exportCsv')}
          </Button>
          <Button variant="primary" onClick={toggleNew} disabled={products.length === 0}>
            {t('register.newLot')}
          </Button>
        </div>
      </div>

      <Alert tone={lotsWithoutReference > 0 ? 'amber' : 'green'} className="mb-4">
        {t('register.completeness', { count: lotsWithoutReference })} — {t('register.completenessHelp')}
      </Alert>

      {products.length === 0 ? (
        <Alert tone="amber" className="mb-4">
          {t('register.noProducts')}{' '}
          <Link to="/products" className="font-semibold underline">
            {t('nav.products')}
          </Link>
        </Alert>
      ) : null}

      {open ? (
        <Card className="mb-4">
          <form className="space-y-3" onSubmit={submit}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('register.lotProduct')} htmlFor="lot-product" required>
                <Select
                  id="lot-product"
                  value={form.productId}
                  onChange={(event) => setForm({ ...form, productId: event.target.value })}
                  required
                >
                  <option value="">—</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.label} ({product.sku})
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('register.lotSupplier')} htmlFor="lot-supplier">
                <Select
                  id="lot-supplier"
                  value={form.supplierId ?? ''}
                  onChange={(event) => setForm({ ...form, supplierId: event.target.value || undefined })}
                >
                  <option value="">—</option>
                  {partners
                    .filter((partner) => partner.kind === 'supplier')
                    .map((partner) => (
                      <option key={partner.id} value={partner.id}>
                        {partner.name}
                      </option>
                    ))}
                </Select>
              </Field>
              <Field label={t('register.lotCustomer')} htmlFor="lot-customer">
                <Select
                  id="lot-customer"
                  value={form.customerId ?? ''}
                  onChange={(event) => setForm({ ...form, customerId: event.target.value || undefined })}
                >
                  <option value="">—</option>
                  {partners
                    .filter((partner) => partner.kind === 'customer')
                    .map((partner) => (
                      <option key={partner.id} value={partner.id}>
                        {partner.name}
                      </option>
                    ))}
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('register.lotQuantity')} htmlFor="lot-quantity" required>
                  <Input
                    id="lot-quantity"
                    type="number"
                    min={0}
                    step="any"
                    value={form.quantity}
                    onChange={(event) => setForm({ ...form, quantity: Number(event.target.value) })}
                  />
                </Field>
                <Field label={t('register.lotUnit')} htmlFor="lot-unit">
                  <Select
                    id="lot-unit"
                    value={form.unit}
                    onChange={(event) =>
                      setForm({ ...form, unit: event.target.value as Lot['unit'] })
                    }
                  >
                    <option value="kg">kg</option>
                    <option value="t">t</option>
                    <option value="pcs">pcs</option>
                  </Select>
                </Field>
              </div>
              <Field label={t('register.lotReceivedAt')} htmlFor="lot-received">
                <Input
                  id="lot-received"
                  type="date"
                  value={form.receivedAt ?? ''}
                  onChange={(event) => setForm({ ...form, receivedAt: event.target.value })}
                />
              </Field>
            </div>
            {error ? <p className="text-sm text-red-700">{error}</p> : null}
            <div className="flex gap-2">
              <Button type="submit" variant="primary">
                {t('register.saveLot')}
              </Button>
              <Button onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
            </div>
          </form>
        </Card>
      ) : null}

      {lots.length > 0 ? <FilterBox id="lots-filter" value={query} onChange={setQuery} /> : null}

      {lots.length === 0 ? (
        <EmptyState title={t('register.empty')} />
      ) : visible.length === 0 ? (
        <EmptyState title={t('register.noMatch')} />
      ) : (
        <Table
          caption={t('register.lotsTitle')}
          head={[
            t('register.lotProduct'),
            t('register.lotSupplier'),
            t('register.lotCustomer'),
            t('register.lotQuantity'),
            t('register.lotReceivedAt'),
            t('common.actions'),
          ]}
        >
          {visible.map((lot) => (
            <tr key={lot.id}>
              <td className="px-4 py-3 font-medium text-slate-900">{productName(lot.productId)}</td>
              <td className="px-4 py-3 text-slate-600">{partnerName(lot.supplierId)}</td>
              <td className="px-4 py-3 text-slate-600">{partnerName(lot.customerId)}</td>
              <td className="px-4 py-3 text-slate-600">
                {lot.quantity} {lot.unit}
              </td>
              <td className="px-4 py-3 text-slate-600">{lot.receivedAt ?? '—'}</td>
              <td className="px-4 py-3">
                <div className="flex gap-1">
                  <Button variant="ghost" className="px-2 py-1" onClick={() => startEdit(lot)}>
                    {t('common.edit')}
                  </Button>
                  <Button variant="ghost" className="px-2 py-1 text-red-700" onClick={() => remove(lot)}>
                    {t('common.delete')}
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  )
}

function ReferencesSection({
  workspaceId,
  lots,
  references,
  productName,
  onMessage,
}: {
  workspaceId: string
  lots: Lot[]
  references: DdsReference[]
  productName: (id: string) => string
  onMessage: (message: string) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const blank = (): DdsReference => ({
    id: uid('ref'),
    workspaceId,
    lotId: '',
    kind: 'dds_reference',
    reference: '',
    receivedAt: new Date().toISOString().slice(0, 10),
  })
  const [form, setForm] = useState<DdsReference>(blank)

  function toggleNew() {
    if (!open) setForm(blank())
    setOpen((value) => !value)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!form.lotId || !form.reference.trim()) {
      setError(t('common.requiredField'))
      return
    }
    await saveReference({ ...form, reference: form.reference.trim() })
    setForm({
      id: uid('ref'),
      workspaceId,
      lotId: '',
      kind: 'dds_reference',
      reference: '',
      receivedAt: new Date().toISOString().slice(0, 10),
    })
    setOpen(false)
    setError('')
    onMessage(t('common.saved'))
  }

  const visible = references.filter((reference) =>
    matches(query, [reference.reference, lotLabel(reference.lotId), reference.receivedAt]),
  )

  function startEdit(reference: DdsReference) {
    setForm({ ...reference })
    setError('')
    setOpen(true)
  }

  function exportCsv() {
    downloadCsv(
      `references-${workspaceId}.csv`,
      ['kind', 'reference', 'lot', 'received_at'],
      visible.map((r) => [r.kind, r.reference, lotLabel(r.lotId), r.receivedAt]),
    )
  }

  async function remove(reference: DdsReference) {
    if (!window.confirm(t('register.deleteConfirm'))) return
    await deleteReference(reference.id, workspaceId)
  }

  function lotLabel(id: string): string {
    const lot = lots.find((item) => item.id === id)
    if (!lot) return id
    return `${productName(lot.productId)} · ${lot.quantity} ${lot.unit}`
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{t('register.referencesTitle')}</h2>
          <p className="text-sm text-slate-600">{t('register.referencesHelp')}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={exportCsv} disabled={visible.length === 0}>
            {t('register.exportCsv')}
          </Button>
          <Button variant="primary" onClick={toggleNew} disabled={lots.length === 0}>
            {t('register.newReference')}
          </Button>
        </div>
      </div>

      {open ? (
        <Card className="mb-4">
          <form className="space-y-3" onSubmit={submit}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('register.refLot')} htmlFor="ref-lot" required>
                <Select
                  id="ref-lot"
                  value={form.lotId}
                  onChange={(event) => setForm({ ...form, lotId: event.target.value })}
                  required
                >
                  <option value="">—</option>
                  {lots.map((lot) => (
                    <option key={lot.id} value={lot.id}>
                      {lotLabel(lot.id)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('register.refKind')} htmlFor="ref-kind">
                <Select
                  id="ref-kind"
                  value={form.kind}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      kind:
                        event.target.value === 'simplified_declaration_identifier'
                          ? 'simplified_declaration_identifier'
                          : 'dds_reference',
                    })
                  }
                >
                  <option value="dds_reference">{t('register.refDds')}</option>
                  <option value="simplified_declaration_identifier">{t('register.refSimplified')}</option>
                </Select>
              </Field>
              <Field label={t('register.refReference')} htmlFor="ref-reference" required>
                <Input
                  id="ref-reference"
                  value={form.reference}
                  onChange={(event) => setForm({ ...form, reference: event.target.value })}
                  required
                />
              </Field>
              <Field label={t('register.refVerification')} htmlFor="ref-verification">
                <Input
                  id="ref-verification"
                  value={form.verificationNumber ?? ''}
                  onChange={(event) => setForm({ ...form, verificationNumber: event.target.value })}
                />
              </Field>
              <Field label={t('register.refReceivedAt')} htmlFor="ref-received">
                <Input
                  id="ref-received"
                  type="date"
                  value={form.receivedAt}
                  onChange={(event) => setForm({ ...form, receivedAt: event.target.value })}
                />
              </Field>
              <Field label={t('register.refSource')} htmlFor="ref-source">
                <Input
                  id="ref-source"
                  value={form.source ?? ''}
                  onChange={(event) => setForm({ ...form, source: event.target.value })}
                />
              </Field>
            </div>
            <Field label={t('register.refNote')} htmlFor="ref-note">
              <Textarea
                id="ref-note"
                value={form.note ?? ''}
                onChange={(event) => setForm({ ...form, note: event.target.value })}
              />
            </Field>
            {error ? <p className="text-sm text-red-700">{error}</p> : null}
            <div className="flex gap-2">
              <Button type="submit" variant="primary">
                {t('register.saveReference')}
              </Button>
              <Button onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
            </div>
          </form>
        </Card>
      ) : null}

      {references.length > 0 ? <FilterBox id="references-filter" value={query} onChange={setQuery} /> : null}

      {references.length === 0 ? (
        <EmptyState title={t('register.empty')} />
      ) : visible.length === 0 ? (
        <EmptyState title={t('register.noMatch')} />
      ) : (
        <Table
          caption={t('register.referencesTitle')}
          head={[
            t('register.refKind'),
            t('register.refReference'),
            t('register.refLot'),
            t('register.refReceivedAt'),
            t('common.actions'),
          ]}
        >
          {visible.map((reference) => (
            <tr key={reference.id}>
              <td className="px-4 py-3 text-slate-600">
                {reference.kind === 'dds_reference' ? t('register.refDds') : t('register.refSimplified')}
              </td>
              <td className="px-4 py-3 font-mono text-xs text-slate-900">{reference.reference}</td>
              <td className="px-4 py-3 text-slate-600">{lotLabel(reference.lotId)}</td>
              <td className="px-4 py-3 text-slate-600">{reference.receivedAt}</td>
              <td className="px-4 py-3">
                <div className="flex gap-1">
                  <Button variant="ghost" className="px-2 py-1" onClick={() => startEdit(reference)}>
                    {t('common.edit')}
                  </Button>
                  <Button variant="ghost" className="px-2 py-1 text-red-700" onClick={() => remove(reference)}>
                    {t('common.delete')}
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  )
}
