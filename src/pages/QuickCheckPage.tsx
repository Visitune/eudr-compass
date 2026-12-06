import { useMemo, useRef, useState } from 'react'
import { useAppStore } from '@/store/appStore'
import { convertQuickToWorkspace } from '@/utils/quickCheck'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { legalData } from '@/data'
import { classifyProduct } from '@/engine/classify'
import { qualify } from '@/engine/qualify'
import { suggestSize } from '@/engine/size'
import { verdictOf, type Verdict } from '@/engine/timeline'
import type {
  Activity,
  Commodity,
  Entity,
  Flow,
  Product,
  Size,
  TimberPlacedPeriod,
  Tri,
} from '@/domain/types'
import { RoleBadge, StatusBadge } from '@/components/Badges'
import { DeliverablesList } from '@/components/Deliverables'
import { ObligationList, WarningList } from '@/components/Legal'
import { SourcesPanel } from '@/components/Sources'
import { Roadmap } from '@/components/Roadmap'
import { Timeline } from '@/components/Timeline'
import { TriSelect } from '@/components/TriSelect'
import { CountrySelect } from '@/components/CountrySelect'
import { CnSearch } from '@/components/CnSearch'
import { Alert, Button, Card, Field, Input, Select } from '@/components/ui'

const activities: Activity[] = [
  'first_placing',
  'export_first',
  'downstream_processing',
  'trading',
  'primary_production',
]
const commodities: Commodity[] = ['cattle', 'cocoa', 'coffee', 'oil_palm', 'rubber', 'soy', 'wood']
type ProductKind = 'raw' | 'ingredient' | 'finished'
const kinds: ProductKind[] = ['raw', 'ingredient', 'finished']
const sizes: Size[] = ['micro', 'small', 'medium', 'large']
const periods: { value: TimberPlacedPeriod; key: string }[] = [
  { value: 'before_2026_12_30', key: 'wizard.timberPlaced.before' },
  { value: 'from_2026_12_30_to_2029', key: 'wizard.timberPlaced.transition' },
  { value: 'from_2029_12_31', key: 'wizard.timberPlaced.from2029' },
  { value: 'unknown', key: 'common.unknown' },
]

interface QuickForm {
  establishment: 'eu' | 'non_eu'
  country: string
  size: Size
  isNaturalPerson: Tri
  establishedSmeBy31122024: Tri
  activity: Activity
  commodity: Commodity
  productKind: ProductKind
  productLabel: string
  cn: string
  origin: string[]
  supplierUpstreamOperator: Tri
  producesOwnCommodity: Tri
  exportProductAlreadyCovered: Tri
  supplierKnownOperatorWithoutReference: Tri
  timberProducedBefore29062023: Tri
  timberPlacedPeriod: TimberPlacedPeriod
}

const initial: QuickForm = {
  establishment: 'eu',
  country: 'FR',
  size: 'small',
  isNaturalPerson: 'no',
  establishedSmeBy31122024: 'unknown',
  activity: 'first_placing',
  commodity: 'cocoa',
  productKind: 'finished',
  productLabel: '',
  cn: '',
  origin: [],
  supplierUpstreamOperator: 'unknown',
  producesOwnCommodity: 'no',
  exportProductAlreadyCovered: 'unknown',
  supplierKnownOperatorWithoutReference: 'no',
  timberProducedBefore29062023: 'unknown',
  timberPlacedPeriod: 'unknown',
}

const verdictTone: Record<Verdict, 'blue' | 'green' | 'amber'> = {
  concerned: 'blue',
  not_concerned: 'green',
  to_verify: 'amber',
}

export function QuickCheckPage() {
  const { t } = useTranslation()
  const [form, setForm] = useState<QuickForm>(initial)
  const [fig, setFig] = useState({ employees: '', turnover: '', balance: '' })
  const [sizeNote, setSizeNote] = useState<Size | null>(null)
  const [submitted, setSubmitted] = useState<QuickForm | null>(null)
  const resultRef = useRef<HTMLElement>(null)

  function set<K extends keyof QuickForm>(key: K, value: QuickForm[K]) {
    setForm((previous) => ({ ...previous, [key]: value }))
  }

  const canBeDeferred = form.size === 'micro' || form.size === 'small' || form.isNaturalPerson === 'yes'
  const asksDeferral =
    canBeDeferred && (form.activity === 'first_placing' || form.activity === 'export_first' || form.activity === 'primary_production')

  const stale = submitted !== null && JSON.stringify(submitted) !== JSON.stringify(form)

  const outcome = useMemo(() => {
    if (!submitted) return null
    const now = new Date().toISOString()
    const entity: Entity = {
      id: 'quick-entity',
      workspaceId: 'quick',
      legalName: '',
      establishment: submitted.establishment,
      size: submitted.size,
      country: submitted.country.trim().toUpperCase() || 'FR',
      isNaturalPerson: submitted.isNaturalPerson === 'yes',
      establishedSmeBy31122024: submitted.establishedSmeBy31122024,
    }
    const hasProduct = submitted.cn.trim() !== '' || submitted.productLabel.trim() !== ''
    const products: Product[] = hasProduct
      ? [
          {
            id: 'quick-product',
            workspaceId: 'quick',
            sku: '',
            label: submitted.productLabel.trim(),
            cn: submitted.cn.trim() || undefined,
            classification: classifyProduct(
              { label: submitted.productLabel, cn: submitted.cn },
              legalData,
            ),
            createdAt: now,
          },
        ]
      : []
    const origins = submitted.origin
    const flow: Flow = {
      id: 'quick-flow',
      workspaceId: 'quick',
      entityId: entity.id,
      activity: submitted.activity,
      commodity: submitted.commodity,
      originCountries: origins,
      productIds: products.map((p) => p.id),
      supplierUpstreamOperator: submitted.supplierUpstreamOperator,
      producesOwnCommodity: submitted.producesOwnCommodity,
      exportProductAlreadyCovered: submitted.exportProductAlreadyCovered,
      supplierKnownOperatorWithoutReference: submitted.supplierKnownOperatorWithoutReference,
      ...(submitted.commodity === 'wood'
        ? {
            timberProducedBefore29062023: submitted.timberProducedBefore29062023,
            timberPlacedPeriod: submitted.timberPlacedPeriod,
          }
        : {}),
      createdAt: now,
    }
    const result = qualify(entity, flow, legalData, { products })
    return { result, products, entity, flow }
  }, [submitted])

  return (
    <>
    <div className="print:hidden">
      <header className="mb-6 max-w-3xl">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl text-slate-900 text-balance">{t('quick.title')}</h1>
        <p className="mt-1 text-sm text-slate-600">{t('quick.intro')}</p>
      </header>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <form
          className="space-y-6"
          onSubmit={(event) => {
            event.preventDefault()
            setSubmitted({ ...form })
            requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
          }}
          aria-label={t('quick.title')}
        >
          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">{t('quick.company')}</h2>
            <Field label={t('entity.establishment')} htmlFor="q-establishment">
              <Select
                id="q-establishment"
                value={form.establishment}
                onChange={(e) => set('establishment', e.target.value as 'eu' | 'non_eu')}
              >
                <option value="eu">{t('entity.eu')}</option>
                <option value="non_eu">{t('entity.nonEu')}</option>
              </Select>
            </Field>
            <Field label={t('quick.country')} htmlFor="q-country" help={t('quick.countryHelp')}>
              <CountrySelect
                id="q-country"
                value={form.country ? [form.country] : []}
                onChange={(v) => set('country', v[0] ?? '')}
              />
            </Field>
            <Field label={t('entity.size')} htmlFor="q-size" help={t('entity.sizeHelp')}>
              <Select id="q-size" value={form.size} onChange={(e) => set('size', e.target.value as Size)}>
                {sizes.map((size) => (
                  <option key={size} value={size}>
                    {t(`entity.${size}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <details className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
              <summary className="cursor-pointer font-medium text-slate-800">{t('quick.sizeHelper.title')}</summary>
              <p className="mt-2 text-xs text-slate-600">{t('quick.sizeHelper.intro')}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <Field label={t('quick.sizeHelper.employees')} htmlFor="q-emp">
                  <Input id="q-emp" inputMode="numeric" value={fig.employees} onChange={(e) => setFig({ ...fig, employees: e.target.value })} />
                </Field>
                <Field label={t('quick.sizeHelper.turnover')} htmlFor="q-turn">
                  <Input id="q-turn" inputMode="numeric" value={fig.turnover} onChange={(e) => setFig({ ...fig, turnover: e.target.value })} />
                </Field>
                <Field label={t('quick.sizeHelper.balance')} htmlFor="q-bal">
                  <Input id="q-bal" inputMode="numeric" value={fig.balance} onChange={(e) => setFig({ ...fig, balance: e.target.value })} />
                </Field>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button
                  disabled={![fig.employees, fig.turnover, fig.balance].every((v) => v.trim() !== '' && Number.isFinite(Number(v)))}
                  onClick={() => {
                    const size = suggestSize(
                      { employees: Number(fig.employees), turnover: Number(fig.turnover), balanceSheet: Number(fig.balance) },
                      legalData.smeThresholds,
                    )
                    set('size', size)
                    setSizeNote(size)
                  }}
                >
                  {t('quick.sizeHelper.apply')}
                </Button>
                {sizeNote ? (
                  <span role="status" className="text-sm font-medium text-brand-800">
                    {t('quick.sizeHelper.result', { size: t(`entity.${sizeNote}`) })}
                  </span>
                ) : null}
              </div>
              <p className="mt-2 text-xs text-slate-600">{t('quick.sizeHelper.caveat')}</p>
              <table className="mt-3 w-full text-xs tabular-nums">
                <caption className="sr-only">{t('quick.sizeHelper.table')}</caption>
                <thead>
                  <tr className="text-left text-slate-600">
                    <th scope="col" className="py-1 pr-2 font-medium">{t('entity.size')}</th>
                    <th scope="col" className="py-1 pr-2 font-medium">{t('quick.sizeHelper.employees')}</th>
                    <th scope="col" className="py-1 pr-2 font-medium">{t('quick.sizeHelper.turnover')}</th>
                    <th scope="col" className="py-1 font-medium">{t('quick.sizeHelper.balance')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(['micro', 'small', 'medium'] as const).map((k) => {
                    const c = legalData.smeThresholds.categories[k]
                    return (
                      <tr key={k} className="border-t border-slate-200">
                        <th scope="row" className="py-1 pr-2 text-left font-medium text-slate-800">{t(`entity.${k}`)}</th>
                        <td className="py-1 pr-2">≤ {c.employeesMax}</td>
                        <td className="py-1 pr-2">≤ {c.turnoverMax?.toLocaleString('fr-FR')}</td>
                        <td className="py-1">≤ {c.balanceSheetMax?.toLocaleString('fr-FR')}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <p className="mt-1 text-xs text-amber-800">{legalData.smeThresholds.verified ? '' : t('sources.unverified')}</p>
            </details>
            <Field label={t('entity.naturalPerson')} htmlFor="q-natural">
              <TriSelect
                id="q-natural"
                includeUnknown={false}
                value={form.isNaturalPerson}
                onChange={(v) => set('isNaturalPerson', v)}
              />
            </Field>
            {asksDeferral ? (
              <Field
                label={t('entity.established2024')}
                htmlFor="q-2024"
                help={t('entity.established2024Help')}
              >
                <TriSelect
                  id="q-2024"
                  value={form.establishedSmeBy31122024}
                  onChange={(v) => set('establishedSmeBy31122024', v)}
                />
              </Field>
            ) : null}
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">{t('quick.activityBlock')}</h2>
            <Field label={t('qualifier.activity')} htmlFor="q-activity" help={t(`activity.${form.activity}_help`)}>
              <Select
                id="q-activity"
                value={form.activity}
                onChange={(e) => set('activity', e.target.value as Activity)}
              >
                {activities.map((a) => (
                  <option key={a} value={a}>
                    {t(`activity.${a}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('qualifier.commodity')} htmlFor="q-commodity">
              <Select
                id="q-commodity"
                value={form.commodity}
                onChange={(e) => set('commodity', e.target.value as Commodity)}
              >
                {commodities.map((c) => (
                  <option key={c} value={c}>
                    {t(`commodity.${c}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('quick.kind.label')} htmlFor="q-kind" help={t(`quick.kind.${form.productKind}_help`)}>
              <Select id="q-kind" value={form.productKind} onChange={(e) => set('productKind', e.target.value as ProductKind)}>
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {t(`quick.kind.${k}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('quick.productLabel')} htmlFor="q-label">
              <Input
                id="q-label"
                value={form.productLabel}
                placeholder={t('quick.productPlaceholder')}
                onChange={(e) => set('productLabel', e.target.value)}
              />
            </Field>
            <Field label={t('cnSearch.label')} htmlFor="q-cnsearch" help={t('cnSearch.help')}>
              <CnSearch
                id="q-cnsearch"
                onPick={(entry) => {
                  setForm((previous) => ({
                    ...previous,
                    cn: entry.cn.replace(/^ex\s+/, ''),
                    commodity: entry.commodity,
                  }))
                }}
              />
            </Field>
            <Field label={t('quick.cn')} htmlFor="q-cn" help={t('quick.cnHelp')}>
              <Input
                id="q-cn"
                value={form.cn}
                inputMode="numeric"
                placeholder="1806 10 15"
                className="w-48 tabular-nums"
                onChange={(e) => set('cn', e.target.value)}
              />
            </Field>
            <Field label={t('quick.origin')} htmlFor="q-origin" help={t('quick.originHelp')}>
              <CountrySelect id="q-origin" multiple value={form.origin} onChange={(v) => set('origin', v)} />
            </Field>

            {form.activity === 'primary_production' ? (
              <Field label={t('wizard.ownCommodityQuestion')} htmlFor="q-own" help={t('wizard.ownCommodityHelp')}>
                <TriSelect id="q-own" value={form.producesOwnCommodity} onChange={(v) => set('producesOwnCommodity', v)} />
              </Field>
            ) : null}
            {form.activity === 'downstream_processing' || form.activity === 'trading' ? (
              <Field label={t('wizard.q11Question')} htmlFor="q-q11" help={t('wizard.q11Help')}>
                <TriSelect
                  id="q-q11"
                  includeUnknown={false}
                  value={form.supplierKnownOperatorWithoutReference}
                  onChange={(v) => set('supplierKnownOperatorWithoutReference', v)}
                />
              </Field>
            ) : null}
            {form.activity === 'export_first' ? (
              <Field label={t('wizard.q12Question')} htmlFor="q-q12" help={t('wizard.q12Help')}>
                <TriSelect
                  id="q-q12"
                  value={form.exportProductAlreadyCovered}
                  onChange={(v) => set('exportProductAlreadyCovered', v)}
                />
              </Field>
            ) : null}
            {form.commodity === 'wood' ? (
              <>
                <Field
                  label={t('wizard.timberProducedQuestion')}
                  htmlFor="q-timber-produced"
                  help={t('wizard.timberProducedHelp')}
                >
                  <TriSelect
                    id="q-timber-produced"
                    value={form.timberProducedBefore29062023}
                    onChange={(v) => set('timberProducedBefore29062023', v)}
                  />
                </Field>
                <Field
                  label={t('wizard.timberPlacedQuestion')}
                  htmlFor="q-timber-placed"
                  help={t('wizard.timberPlacedHelp')}
                >
                  <Select
                    id="q-timber-placed"
                    value={form.timberPlacedPeriod}
                    onChange={(e) => set('timberPlacedPeriod', e.target.value as TimberPlacedPeriod)}
                  >
                    {periods.map((p) => (
                      <option key={p.value} value={p.value}>
                        {t(p.key)}
                      </option>
                    ))}
                  </Select>
                </Field>
              </>
            ) : null}
          </Card>

          <Button type="submit" variant="primary" className="w-full py-2.5">
            {t('quick.submit')}
          </Button>
        </form>

        <section ref={resultRef} aria-live="polite" aria-label={t('quick.resultTitle')} className="min-w-0 scroll-mt-6 space-y-4">
          {!outcome ? (
            <Card className="border-dashed bg-white/60 shadow-none">
              <h2 className="text-base font-semibold text-slate-900">{t('quick.emptyTitle')}</h2>
              <ol className="mt-3 space-y-2 text-sm text-slate-700">
                <li>{t('quick.empty1')}</li>
                <li>{t('quick.empty2')}</li>
                <li>{t('quick.empty3')}</li>
              </ol>
              <p className="mt-4 text-sm text-slate-600">
                {t('quick.needGuide')}{' '}
                <Link to="/guide" className="font-semibold text-brand-800 underline">
                  {t('nav.guide')}
                </Link>
              </p>
            </Card>
          ) : (
            <>
            {stale ? (
              <Alert tone="amber">
                <p className="font-medium">{t('quick.stale')}</p>
                <Button
                  variant="primary"
                  className="mt-2"
                  onClick={() => setSubmitted({ ...form })}
                >
                  {t('quick.recompute')}
                </Button>
              </Alert>
            ) : null}
            <Result
              outcome={outcome}
              commodity={submitted?.commodity ?? 'cocoa'}
              kind={submitted?.productKind ?? 'finished'}
            />
            </>
          )}
        </section>
      </div>
    </div>
    {outcome && submitted ? (
      <Roadmap
        result={outcome.result}
        profile={{
          establishment: submitted.establishment,
          country: submitted.country,
          size: submitted.size,
          isNaturalPerson: submitted.isNaturalPerson,
          activity: submitted.activity,
          commodity: submitted.commodity,
          kind: submitted.productKind,
          productLabel: submitted.productLabel,
          cn: submitted.cn,
          origin: submitted.origin.join(', '),
        }}
      />
    ) : null}
    </>
  )
}

function Result({
  outcome,
  commodity,
  kind,
}: {
  outcome: {
    result: ReturnType<typeof qualify>
    products: Product[]
    entity: Entity
    flow: Flow
  }
  commodity: Commodity
  kind: ProductKind
}) {
  const { t } = useTranslation()
  const { result, products } = outcome
  const navigate = useNavigate()
  const workspaceId = useAppStore((s) => s.currentWorkspaceId)
  const setCurrentWorkspace = useAppStore((s) => s.setCurrentWorkspace)
  const [converting, setConverting] = useState(false)
  const [convertError, setConvertError] = useState(false)

  async function convert() {
    setConverting(true)
    setConvertError(false)
    try {
      const id = await convertQuickToWorkspace({
        entity: outcome.entity,
        flow: outcome.flow,
        products,
        workspaceId,
        workspaceName: t('quick.convert.workspaceName'),
        entityName: t('quick.convert.entityName'),
      })
      setCurrentWorkspace(id)
      navigate('/qualification')
    } catch {
      setConvertError(true)
      setConverting(false)
    }
  }
  const verdict = verdictOf(result)
  const product = products[0]

  return (
    <>
      <Alert tone={verdictTone[verdict]} className="p-5">
        <h2 className="text-xl font-semibold text-balance">{t(`quick.verdict.${verdict}.title`)}</h2>
        <p className="mt-1">{t(`quick.verdict.${verdict}.text`)}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <RoleBadge role={result.role} />
          {product?.classification ? <StatusBadge status={product.classification.status} /> : null}
          <span className="text-xs">{t(`commodity.${commodity}`)}</span>
        </div>
        <Button variant="primary" className="mt-4 w-full sm:w-auto" onClick={() => window.print()}>
          {t('roadmap.print')}
        </Button>
        <p className="mt-2 text-xs">{t('roadmap.printHint')}</p>
      </Alert>

      <Timeline result={result} />

      <Card>
        <h2 className="mb-1 text-lg font-semibold text-slate-900">{t('quick.produceTitle')}</h2>
        <p className="mb-3 text-sm text-slate-600">{t('quick.produceHelp')}</p>
        <DeliverablesList ids={result.obligations} />
        {result.role !== 'out_of_scope' ? (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-sm font-semibold text-slate-900">{t(`quick.kind.${kind}`)}</p>
            <p className="mt-0.5 text-sm text-slate-700">{t(`quick.kind.${kind}_note`)}</p>
          </div>
        ) : null}
      </Card>

      <Card>
        <h2 className="mb-1 text-lg font-semibold text-slate-900">{t('quick.expectedTitle')}</h2>
        <p className="mb-3 text-sm text-slate-600">{t(`role.${result.role}_desc`)}</p>
        <ObligationList ids={result.obligations} />
        <p className="mt-3 text-sm text-slate-700">
          {t('wizard.registerLabel')} : {result.mustRegisterInInformationSystem ? t('common.yes') : t('common.no')}
        </p>
      </Card>

      {result.warnings.length > 0 ? (
        <Card>
          <h2 className="mb-2 text-lg font-semibold text-slate-900">{t('wizard.warningsLabel')}</h2>
          <WarningList warnings={result.warnings} blocking={result.blocking} />
        </Card>
      ) : null}

      <Card>
        <SourcesPanel result={result} products={products} />
      </Card>

      <Card className="bg-slate-50 shadow-none">
        <h2 className="text-base font-semibold text-slate-900">{t('quick.nextTitle')}</h2>
        <p className="mt-1 text-sm text-slate-700">{t('quick.nextText')}</p>
        {convertError ? (
          <p role="alert" className="mt-2 text-sm font-medium text-red-700">
            {t('quick.convert.error')}
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            to="/qualification"
            className="inline-flex rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800"
          >
            {t('quick.nextCta')}
          </Link>
          <Button variant="primary" disabled={converting} onClick={() => void convert()}>
            {workspaceId ? t('quick.convert.add') : t('quick.convert.create')}
          </Button>
          <Link
            to="/guide"
            className="inline-flex rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            {t('nav.guide')}
          </Link>
        </div>
      </Card>

      <p className="text-xs text-slate-600">{t('app.disclaimer')}</p>
    </>
  )
}
