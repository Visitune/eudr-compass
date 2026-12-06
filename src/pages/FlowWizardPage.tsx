import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useWorkspaceData } from '@/hooks/useWorkspaceData'
import { useAppStore } from '@/store/appStore'
import { saveFlow, saveProduct } from '@/db/repositories'
import { db } from '@/db/db'
import { legalData } from '@/data'
import { classifyProduct } from '@/engine/classify'
import { CnSearch } from '@/components/CnSearch'
import { nowIso, uid } from '@/utils/id'
import type { Activity, Commodity, Flow, Product, TimberPlacedPeriod, Tri } from '@/domain/types'
import { StatusBadge } from '@/components/Badges'
import { CountrySelect } from '@/components/CountrySelect'
import { Button, Card, Field, Input, PageHeader, Progress, cx } from '@/components/ui'

type StepId =
  | 'label'
  | 'activity'
  | 'commodity'
  | 'origin'
  | 'products'
  | 'supplier'
  | 'own'
  | 'q11'
  | 'q12'
  | 'timber'
  | 'summary'

const activities: Activity[] = [
  'first_placing',
  'export_first',
  'downstream_processing',
  'trading',
  'primary_production',
]
const commodities: Commodity[] = ['cattle', 'cocoa', 'coffee', 'oil_palm', 'rubber', 'soy', 'wood']

export function FlowWizardPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const workspaceId = useAppStore((s) => s.currentWorkspaceId)
  const { entities, products } = useWorkspaceData(workspaceId)
  const entity = entities[0]
  const { flowId } = useParams()
  const [editing, setEditing] = useState<Flow | null>(null)
  const [loadState, setLoadState] = useState<'idle' | 'loading' | 'missing'>(flowId ? 'loading' : 'idle')
  const [quick, setQuick] = useState({ label: '', cn: '' })

  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    label: '',
    activity: 'first_placing' as Activity,
    commodity: 'cocoa' as Commodity,
    originCountries: [] as string[],
    productIds: [] as string[],
    supplierUpstreamOperator: 'unknown' as Tri,
    producesOwnCommodity: 'no' as Tri,
    exportProductAlreadyCovered: 'unknown' as Tri,
    supplierKnownOperatorWithoutReference: 'no' as Tri,
    timberProducedBefore29062023: 'unknown' as Tri,
    timberPlacedPeriod: 'unknown' as TimberPlacedPeriod,
  })

  useEffect(() => {
    if (!flowId) return
    let alive = true
    void db.flows.get(flowId).then((flow) => {
      if (!alive) return
      if (!flow) {
        setLoadState('missing')
        return
      }
      setEditing(flow)
      setForm({
        label: flow.label ?? '',
        activity: flow.activity,
        commodity: flow.commodity,
        originCountries: flow.originCountries,
        productIds: flow.productIds,
        supplierUpstreamOperator: flow.supplierUpstreamOperator ?? 'unknown',
        producesOwnCommodity: flow.producesOwnCommodity ?? 'no',
        exportProductAlreadyCovered: flow.exportProductAlreadyCovered ?? 'unknown',
        supplierKnownOperatorWithoutReference: flow.supplierKnownOperatorWithoutReference ?? 'no',
        timberProducedBefore29062023: flow.timberProducedBefore29062023 ?? 'unknown',
        timberPlacedPeriod: flow.timberPlacedPeriod ?? 'unknown',
      })
      setLoadState('idle')
    })
    return () => {
      alive = false
    }
  }, [flowId])

  async function addQuickProduct() {
    if (!workspaceId || (!quick.label.trim() && !quick.cn.trim())) return
    const product: Product = {
      id: uid('prd'),
      workspaceId,
      sku: uid('sku'),
      label: quick.label.trim() || quick.cn.trim(),
      cn: quick.cn.trim() || undefined,
      classification: classifyProduct({ label: quick.label, cn: quick.cn }, legalData),
      createdAt: nowIso(),
    }
    await saveProduct(product)
    update('productIds', [...form.productIds, product.id])
    setQuick({ label: '', cn: '' })
  }

  const steps = useMemo<StepId[]>(() => {
    const list: StepId[] = ['label', 'activity', 'commodity', 'origin', 'products', 'supplier']
    if (form.activity === 'primary_production') list.push('own')
    if (form.activity === 'downstream_processing' || form.activity === 'trading') list.push('q11')
    if (form.activity === 'export_first') list.push('q12')
    if (form.commodity === 'wood') list.push('timber')
    list.push('summary')
    return list
  }, [form.activity, form.commodity])

  const current = steps[Math.min(step, steps.length - 1)]

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((previous) => ({ ...previous, [key]: value }))
    setError('')
  }

  function canContinue(): boolean {
    if (current === 'origin') return form.originCountries.length > 0
    return true
  }

  async function finish() {
    if (!entity || !workspaceId) return
    setSaving(true)
    const flow: Flow = {
      id: editing?.id ?? uid('flow'),
      workspaceId,
      entityId: editing?.entityId ?? entity.id,
      label: form.label.trim() || undefined,
      activity: form.activity,
      commodity: form.commodity,
      originCountries: form.originCountries,
      productIds: form.productIds,
      supplierUpstreamOperator: form.supplierUpstreamOperator,
      producesOwnCommodity: form.producesOwnCommodity,
      exportProductAlreadyCovered: form.exportProductAlreadyCovered,
      supplierKnownOperatorWithoutReference: form.supplierKnownOperatorWithoutReference,
      ...(form.commodity === 'wood'
        ? {
            timberProducedBefore29062023: form.timberProducedBefore29062023,
            timberPlacedPeriod: form.timberPlacedPeriod,
          }
        : {}),
      createdAt: editing?.createdAt ?? nowIso(),
    }
    await saveFlow(flow)
    navigate(`/qualification/${flow.id}`)
  }

  if (!workspaceId) return null

  if (loadState === 'missing') {
    return (
      <Card>
        <p className="text-sm text-slate-700">{t('wizard.flowNotFound')}</p>
        <Link to="/qualification" className="mt-3 inline-block text-sm font-semibold text-brand-700 underline">
          {t('nav.qualification')}
        </Link>
      </Card>
    )
  }
  if (loadState === 'loading') return null

  if (!entity) {
    return (
      <Card>
        <p className="text-sm text-slate-700">{t('qualifier.entityMissing')}</p>
        <Link to="/qualification" className="mt-3 inline-block text-sm font-semibold text-brand-700 underline">
          {t('qualifier.emptyEntityCta')}
        </Link>
      </Card>
    )
  }

  const total = steps.length
  const progress = ((Math.min(step, total - 1) + 1) / total) * 100

  return (
    <div>
      <PageHeader title={t('wizard.title')} subtitle={`${t('entity.title')} : ${entity.legalName}`} />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,46rem)_minmax(0,1fr)]">
      <Card>
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
            <span>{t('wizard.step', { current: Math.min(step + 1, total), total })}</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <Progress value={progress} label={t('wizard.step', { current: step + 1, total })} />
        </div>

        {current === 'label' ? (
          <section aria-labelledby="step-label">
            <h2 id="step-label" className="mb-3 text-lg font-semibold text-slate-900">
              {t('wizard.labelQuestion')}
            </h2>
            <Field label={t('wizard.labelQuestion')} htmlFor="wizard-label" hideLabel>
              <Input
                id="wizard-label"
                value={form.label}
                placeholder={t('wizard.labelPlaceholder')}
                onChange={(event) => update('label', event.target.value)}
                autoFocus
              />
            </Field>
          </section>
        ) : null}

        {current === 'activity' ? (
          <ChoiceGroup
            legend={t('wizard.activityQuestion')}
            help={t('wizard.activityHelp')}
            name="activity"
            value={form.activity}
            options={activities.map((activity) => ({
              value: activity,
              label: t(`activity.${activity}`),
              description: t(`activity.${activity}_help`),
            }))}
            onChange={(value) => update('activity', value as Activity)}
          />
        ) : null}

        {current === 'commodity' ? (
          <ChoiceGroup
            legend={t('wizard.commodityQuestion')}
            help={t('wizard.commodityHelp')}
            name="commodity"
            value={form.commodity}
            options={commodities.map((commodity) => ({
              value: commodity,
              label: t(`commodity.${commodity}`),
            }))}
            onChange={(value) => update('commodity', value as Commodity)}
          />
        ) : null}

        {current === 'origin' ? (
          <section aria-labelledby="step-origin">
            <h2 id="step-origin" className="mb-1 text-lg font-semibold text-slate-900">
              {t('wizard.originQuestion')}
            </h2>
            <p className="mb-4 text-sm text-slate-600">{t('wizard.originHelp')}</p>
            <Field label={t('wizard.originQuestion')} htmlFor="origin-input">
              <CountrySelect
                id="origin-input"
                multiple
                value={form.originCountries}
                onChange={(value) => update('originCountries', value)}
              />
            </Field>
            {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
          </section>
        ) : null}

        {current === 'products' ? (
          <section aria-labelledby="step-products">
            <h2 id="step-products" className="mb-1 text-lg font-semibold text-slate-900">
              {t('wizard.productsQuestion')}
            </h2>
            <p className="mb-4 text-sm text-slate-600">{t('wizard.productsHelp')}</p>
            {products.length === 0 ? (
              <p className="text-sm text-slate-600">{t('wizard.noProducts')}</p>
            ) : (
              <ul className="space-y-2">
                {products.map((product) => (
                  <li key={product.id}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3">
                      <input
                        type="checkbox"
                        checked={form.productIds.includes(product.id)}
                        onChange={(event) =>
                          update(
                            'productIds',
                            event.target.checked
                              ? [...form.productIds, product.id]
                              : form.productIds.filter((id) => id !== product.id),
                          )
                        }
                      />
                      <span className="flex-1">
                        <span className="block text-sm font-medium text-slate-900">{product.label}</span>
                        <span className="block text-xs text-slate-500">
                          {product.sku}
                          {product.cn ? ` · ${product.cn}` : ''}
                        </span>
                      </span>
                      {product.classification ? (
                        <StatusBadge status={product.classification.status} />
                      ) : null}
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-3">
              <p className="text-sm font-semibold text-slate-900">{t('wizard.quickProductTitle')}</p>
              <p className="mt-0.5 text-xs text-slate-600">{t('wizard.quickProductHelp')}</p>
              <div className="mt-2 space-y-2">
                <CnSearch
                  id="wizard-cnsearch"
                  onPick={(entry) =>
                    setQuick((previous) => ({
                      cn: entry.cn.replace(/^ex\s+/, ''),
                      label: previous.label || (i18n.language.startsWith('en') ? entry.label.en : entry.label.fr),
                    }))
                  }
                />
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_9rem]">
                  <Field label={t('products.label')} htmlFor="wizard-quick-label">
                    <Input
                      id="wizard-quick-label"
                      value={quick.label}
                      onChange={(event) => setQuick({ ...quick, label: event.target.value })}
                    />
                  </Field>
                  <Field label={t('products.cn')} htmlFor="wizard-quick-cn">
                    <Input
                      id="wizard-quick-cn"
                      value={quick.cn}
                      onChange={(event) => setQuick({ ...quick, cn: event.target.value })}
                    />
                  </Field>
                </div>
                <Button onClick={() => void addQuickProduct()} disabled={!quick.label.trim() && !quick.cn.trim()}>
                  {t('wizard.quickProductAdd')}
                </Button>
              </div>
            </div>
          </section>
        ) : null}

        {current === 'supplier' ? (
          <ChoiceGroup
            legend={t('wizard.supplierQuestion')}
            help={t('wizard.supplierHelp')}
            name="supplier"
            value={form.supplierUpstreamOperator}
            options={[
              { value: 'yes', label: t('common.yes') },
              { value: 'no', label: t('common.no') },
              { value: 'unknown', label: t('common.unknown') },
            ]}
            onChange={(value) => update('supplierUpstreamOperator', value as Tri)}
          />
        ) : null}

        {current === 'own' ? (
          <ChoiceGroup
            legend={t('wizard.ownCommodityQuestion')}
            help={t('wizard.ownCommodityHelp')}
            name="own"
            value={form.producesOwnCommodity}
            options={[
              { value: 'yes', label: t('common.yes') },
              { value: 'no', label: t('common.no') },
              { value: 'unknown', label: t('common.unknown') },
            ]}
            onChange={(value) => update('producesOwnCommodity', value as Tri)}
          />
        ) : null}

        {current === 'q11' ? (
          <ChoiceGroup
            legend={t('wizard.q11Question')}
            help={t('wizard.q11Help')}
            name="q11"
            tone="danger"
            value={form.supplierKnownOperatorWithoutReference}
            options={[
              { value: 'no', label: t('common.no') },
              { value: 'yes', label: t('common.yes') },
              { value: 'unknown', label: t('common.unknown') },
            ]}
            onChange={(value) => update('supplierKnownOperatorWithoutReference', value as Tri)}
          />
        ) : null}

        {current === 'timber' ? (
          <>
            <ChoiceGroup
              legend={t('wizard.timberProducedQuestion')}
              help={t('wizard.timberProducedHelp')}
              name="timberProduced"
              value={form.timberProducedBefore29062023}
              options={[
                { value: 'yes', label: t('common.yes') },
                { value: 'no', label: t('common.no') },
                { value: 'unknown', label: t('common.unknown') },
              ]}
              onChange={(value) => update('timberProducedBefore29062023', value as Tri)}
            />
            <ChoiceGroup
              legend={t('wizard.timberPlacedQuestion')}
              help={t('wizard.timberPlacedHelp')}
              name="timberPlaced"
              value={form.timberPlacedPeriod}
              options={[
                { value: 'before_2026_12_30', label: t('wizard.timberPlaced.before') },
                { value: 'from_2026_12_30_to_2029', label: t('wizard.timberPlaced.transition') },
                { value: 'from_2029_12_31', label: t('wizard.timberPlaced.from2029') },
                { value: 'unknown', label: t('common.unknown') },
              ]}
              onChange={(value) => update('timberPlacedPeriod', value as TimberPlacedPeriod)}
            />
          </>
        ) : null}

        {current === 'q12' ? (
          <ChoiceGroup
            legend={t('wizard.q12Question')}
            help={t('wizard.q12Help')}
            name="q12"
            value={form.exportProductAlreadyCovered}
            options={[
              { value: 'yes', label: t('common.yes') },
              { value: 'no', label: t('common.no') },
              { value: 'unknown', label: t('common.unknown') },
            ]}
            onChange={(value) => update('exportProductAlreadyCovered', value as Tri)}
          />
        ) : null}

        {current === 'summary' ? (
          <section aria-labelledby="step-summary">
            <h2 id="step-summary" className="mb-3 text-lg font-semibold text-slate-900">
              {t('wizard.summary')}
            </h2>
            <dl className="grid gap-3 sm:grid-cols-2">
              <SummaryItem label={t('qualifier.tableLabel')} value={form.label || '—'} />
              <SummaryItem label={t('qualifier.activity')} value={t(`activity.${form.activity}`)} />
              <SummaryItem label={t('qualifier.commodity')} value={t(`commodity.${form.commodity}`)} />
              <SummaryItem
                label={t('qualifier.origin')}
                value={form.originCountries.join(', ') || '—'}
              />
              <SummaryItem
                label={t('wizard.productsQuestion')}
                value={String(form.productIds.length)}
              />
              <SummaryItem
                label={t('wizard.supplierQuestion')}
                value={t(`common.${form.supplierUpstreamOperator === 'yes' ? 'yes' : form.supplierUpstreamOperator === 'no' ? 'no' : 'unknown'}`)}
              />
            </dl>
            <p className="mt-4 text-sm text-slate-600">{t('wizard.resultDisclaimer')}</p>
          </section>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <Button
            variant="ghost"
            onClick={() => (step === 0 ? navigate('/qualification') : setStep((value) => value - 1))}
          >
            {step === 0 ? t('common.cancel') : t('common.previous')}
          </Button>
          {current === 'summary' ? (
            <Button variant="primary" onClick={finish} disabled={saving}>
              {saving ? t('common.loading') : t('common.finish')}
            </Button>
          ) : (
            <Button
              variant="primary"
              onClick={() => setStep((value) => value + 1)}
              disabled={!canContinue()}
            >
              {t('common.next')}
            </Button>
          )}
        </div>
      </Card>
      <aside className="space-y-4 xl:sticky xl:top-6">
        <Card className="bg-slate-50 shadow-none">
          <h2 className="text-base font-semibold text-slate-900">{t('wizard.asideTitle')}</h2>
          <p className="mt-1 text-sm text-slate-700">{t('wizard.asideText')}</p>
          <Link to="/guide" className="mt-2 inline-block text-sm font-semibold text-brand-800 underline">
            {t('nav.guide')}
          </Link>
        </Card>
      </aside>
      </div>
    </div>
  )
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-slate-900">{value}</dd>
    </div>
  )
}

function ChoiceGroup({
  legend,
  help,
  name,
  value,
  options,
  onChange,
  tone,
}: {
  legend: string
  help?: string
  name: string
  value: string
  options: { value: string; label: string; description?: string }[]
  onChange: (value: string) => void
  tone?: 'danger'
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-lg font-semibold text-slate-900">{legend}</legend>
      {help ? <p className="mb-4 text-sm text-slate-600">{help}</p> : null}
      <div className="space-y-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={cx(
              'flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition',
              value === option.value
                ? tone === 'danger'
                  ? 'border-red-400 bg-red-50'
                  : 'border-brand-500 bg-brand-50'
                : 'border-slate-200 hover:bg-slate-50',
            )}
          >
            <input
              type="radio"
              className="mt-1"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span>
              <span className="block text-sm font-medium text-slate-900">{option.label}</span>
              {option.description ? (
                <span className="block text-xs text-slate-600">{option.description}</span>
              ) : null}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
