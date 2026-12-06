import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { listWorkspaces } from '@/db/repositories'
import { useAppStore } from '@/store/appStore'
import { changeLanguage } from '@/i18n'
import { legalData } from '@/data'
import { formatDate } from '@/utils/format'
import { cx } from './ui'

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

const icons = {
  quick: (
    <Icon>
      <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
    </Icon>
  ),
  guide: (
    <Icon>
      <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" />
      <path d="M4 19V5" />
    </Icon>
  ),
  dashboard: (
    <Icon>
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </Icon>
  ),
  qualification: (
    <Icon>
      <path d="M9 11l3 3 8-8" />
      <path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h9" />
    </Icon>
  ),
  products: (
    <Icon>
      <path d="m21 8-9-5-9 5 9 5z" />
      <path d="M3 8v8l9 5 9-5V8" />
      <path d="M12 13v8" />
    </Icon>
  ),
  register: (
    <Icon>
      <path d="M8 6h13M8 12h13M8 18h13" />
      <path d="M3 6h.01M3 12h.01M3 18h.01" />
    </Icon>
  ),
  report: (
    <Icon>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </Icon>
  ),
  settings: (
    <Icon>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </Icon>
  ),
  more: (
    <Icon>
      <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" />
    </Icon>
  ),
  about: (
    <Icon>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </Icon>
  ),
}

type IconKey = keyof typeof icons

const groups: { key: string; items: { to: string; key: string; tab?: string; icon: IconKey }[] }[] = [
  {
    key: 'nav.groupStart',
    items: [
      { to: '/quick', key: 'nav.quick', tab: 'nav.tabQuick', icon: 'quick' },
      { to: '/guide', key: 'nav.guide', icon: 'guide' },
    ],
  },
  {
    key: 'nav.groupWork',
    items: [
      { to: '/dashboard', key: 'nav.dashboard', tab: 'nav.tabDashboard', icon: 'dashboard' },
      { to: '/qualification', key: 'nav.qualification', tab: 'nav.tabQualification', icon: 'qualification' },
      { to: '/products', key: 'nav.products', icon: 'products' },
      { to: '/register', key: 'nav.register', icon: 'register' },
      { to: '/report', key: 'nav.report', icon: 'report' },
    ],
  },
  {
    key: 'nav.groupMore',
    items: [
      { to: '/settings', key: 'nav.settings', icon: 'settings' },
      { to: '/about', key: 'nav.about', icon: 'about' },
    ],
  },
]

const tabKeys = ['/quick', '/guide', '/dashboard', '/qualification']
const allItems = groups.flatMap((group) => group.items)
const tabItems = allItems.filter((item) => tabKeys.includes(item.to))
const moreItems = allItems.filter((item) => !tabKeys.includes(item.to))

function linkClass({ isActive }: { isActive: boolean }, extra?: string) {
  return cx(
    'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors',
    isActive
      ? 'bg-brand-50 font-semibold text-brand-900'
      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
    extra,
  )
}

export function Layout() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const workspaces = useLiveQuery(() => listWorkspaces(), [], [])
  const currentWorkspaceId = useAppStore((s) => s.currentWorkspaceId)
  const setCurrentWorkspace = useAppStore((s) => s.setCurrentWorkspace)

  const location = useLocation()
  const [moreOpen, setMoreOpen] = useState(false)
  useEffect(() => setMoreOpen(false), [location.pathname])

  const brand = (
    <NavLink to="/quick" className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-700 text-lg font-bold text-white"
      >
        E
      </span>
      <span>
        <span className="block text-sm font-semibold leading-tight text-slate-900">{t('app.name')}</span>
        <span className="block text-xs text-slate-600">{t('app.localNoticeShort')}</span>
      </span>
    </NavLink>
  )

  const workspaceSelect = (id: string) =>
    workspaces.length === 0 ? null : (
    <>
      <label className="sr-only" htmlFor={id}>
        {t('workspace.select')}
      </label>
      <select
        id={id}
        className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
        value={currentWorkspaceId ?? ''}
        onChange={(event) => {
          setCurrentWorkspace(event.target.value)
          navigate('/dashboard')
        }}
      >
        {workspaces.map((workspace) => (
          <option key={workspace.id} value={workspace.id}>
            {workspace.name}
          </option>
        ))}
      </select>
    </>
  )

  const languageSwitch = (
    <div className="flex overflow-hidden rounded-lg border border-slate-300" role="group" aria-label={t('common.language')}>
      {(['fr', 'en'] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          aria-pressed={i18n.language.startsWith(lang)}
          onClick={() => changeLanguage(lang)}
          className={cx(
            'px-2.5 py-1.5 text-xs font-semibold',
            i18n.language.startsWith(lang)
              ? 'bg-brand-700 text-white'
              : 'bg-white text-slate-700 hover:bg-slate-50',
          )}
        >
          {lang.toUpperCase()}
        </button>
      ))}
    </div>
  )

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:shadow"
      >
        {t('nav.menu')}
      </a>

      <aside className="no-print hidden border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 flex h-screen flex-col gap-5 overflow-y-auto p-4">
          {brand}
          <nav aria-label={t('nav.menu')} className="flex-1 space-y-5">
            {groups.map((group) => (
              <div key={group.key}>
                <p className="mb-1 px-2.5 text-xs font-semibold text-slate-600">{t(group.key)}</p>
                <ul className="space-y-0.5">
                  {group.items.map((item) => (
                    <li key={item.to}>
                      <NavLink to={item.to} className={(state) => linkClass(state)}>
                        {icons[item.icon]}
                        {t(item.key)}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <div className="space-y-2">
            {workspaceSelect('workspace-select')}
            {languageSwitch}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5">
            {brand}
            {languageSwitch}
          </div>
        </header>

        <main id="main" className="w-full max-w-[100rem] flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:py-8 lg:pb-8">
          <Outlet />
        </main>

        <footer className="no-print border-t border-slate-200 bg-white">
          <div className="space-y-1 px-4 py-4 text-xs text-slate-600 sm:px-6 lg:px-10">
            <p className="font-medium text-slate-800">{t('app.disclaimer')}</p>
            <p>{t('app.localNotice')}</p>
            <p>
              {t('footer.rules', {
                date: formatDate(legalData.rules.effectiveFrom, i18n.language),
                version: legalData.rules.version,
              })}
            </p>
            <p data-testid="build-id">{t('footer.build', { commit: __BUILD_COMMIT__, date: __BUILD_DATE__ })}</p>
          </div>
        </footer>
      </div>
      <nav
        aria-label={t('nav.menu')}
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {moreOpen ? (
          <div id="more-panel" className="max-h-[70vh] space-y-3 overflow-y-auto border-b border-slate-200 p-3">
            <ul className="grid grid-cols-2 gap-1">
              {moreItems.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} className={(state) => linkClass(state, 'min-h-11')}>
                    {icons[item.icon]}
                    {t(item.key)}
                  </NavLink>
                </li>
              ))}
            </ul>
            {workspaceSelect('workspace-select-mobile')}
          </div>
        ) : null}
        <ul className="grid grid-cols-5">
          {tabItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  cx(
                    'flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[0.7rem] font-medium leading-tight',
                    isActive ? 'text-brand-800' : 'text-slate-600',
                  )
                }
              >
                {icons[item.icon]}
                <span className="max-w-full truncate">{t(item.tab ?? item.key)}</span>
              </NavLink>
            </li>
          ))}
          <li>
            <button
              type="button"
              aria-expanded={moreOpen}
              aria-controls="more-panel"
              onClick={() => setMoreOpen((open) => !open)}
              className={cx(
                'flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-1 text-[0.7rem] font-medium leading-tight',
                moreOpen ? 'text-brand-800' : 'text-slate-600',
              )}
            >
              {icons.more}
              <span>{t('nav.more')}</span>
            </button>
          </li>
        </ul>
      </nav>
    </div>
  )
}
