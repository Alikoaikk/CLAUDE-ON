/**
 * The gate and the shell — "Studio".
 *
 * Everything under /admin renders inside this, so an unauthenticated visitor
 * gets the sign-in screen instead of any screen below — **including screens
 * added later, without each having to remember to check**. Signed in, the
 * chrome offers only the screens this account's capabilities can use, from
 * ONE rule (`visibleScreens`) worn by the sidebar and nothing else — a rule
 * that lived in two files would eventually be widened in only one of them.
 *
 * An account whose roles were all removed lands on a plain "this account
 * cannot reach anything" panel — a page, not a redirect loop.
 */

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  Activity,
  CornerDownRight,
  ExternalLink,
  FileText,
  Inbox,
  LayoutGrid,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Navigation,
  PanelBottom,
  Plus,
  Search,
  Sun,
  UserRound,
  Users,
} from 'lucide-react'
import { pageLabel } from '@shared/routes'
import { getMyCounts, getSession, listPages, signIn, signOut } from '../api'
import type { PageSummary, QueueCounts, SessionUser } from '../types'
import { SessionContext } from './session'
import { Button, Chip, Field, Input, Notice, Panel } from './chrome'
import HologramMark from './HologramMark'
import './admin.css'

/* --------------------------------- theme --------------------------------- */

type ThemePref = 'auto' | 'light' | 'dark'
const THEME_KEY = 'claude-on-cms-theme'
const NEXT: Record<ThemePref, ThemePref> = { auto: 'light', light: 'dark', dark: 'auto' }
const THEME_ICON = { auto: Monitor, light: Sun, dark: Moon }
const THEME_LABEL = { auto: 'System', light: 'Light', dark: 'Dark' }

/** The editor's own light/dark, persisted, independent of the public site. */
function useCmsTheme() {
  const [pref, setPref] = useState<ThemePref>(() => {
    const saved = typeof localStorage !== 'undefined' && localStorage.getItem(THEME_KEY)
    return saved === 'light' || saved === 'dark' || saved === 'auto' ? saved : 'auto'
  })
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
  )

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = () => setSystemDark(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, pref)
    } catch {
      /* private mode — the toggle still works for this session */
    }
  }, [pref])

  const resolved: 'light' | 'dark' = pref === 'auto' ? (systemDark ? 'dark' : 'light') : pref
  return { pref, resolved, cycle: () => setPref((p) => NEXT[p]) }
}

function ThemeToggle({ pref, cycle }: { pref: ThemePref; cycle: () => void }) {
  const Icon = THEME_ICON[pref]
  return (
    <Button
      variant="quiet"
      size="sm"
      onClick={cycle}
      title={`Theme: ${THEME_LABEL[pref]} — click to change`}
      aria-label={`Theme: ${THEME_LABEL[pref]}. Click to change.`}
    >
      <Icon size={15} />
    </Button>
  )
}

/* --------------------------------- wordmark --------------------------------- */

function Wordmark({ theme, size = 30 }: { theme: 'light' | 'dark'; size?: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="cms-holo">
        <HologramMark size={size} theme={theme} />
      </span>
      <span className="flex items-baseline gap-1.5 leading-none">
        <span className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">
          Claude<span className="cms-wordmark-accent">-ON</span>
        </span>
        <span className="hidden text-[10px] font-semibold tracking-[0.22em] text-[var(--cms-faint)] uppercase sm:inline">
          Studio
        </span>
      </span>
    </span>
  )
}

/* -------------------------------- signed out -------------------------------- */

function SignedOutFrame({ theme, children }: { theme: 'light' | 'dark'; children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-[23rem]">
        <div className="mb-7 flex flex-col items-center text-center">
          <span className="cms-holo mb-4">
            <HologramMark size={64} theme={theme} />
          </span>
          <p className="text-[18px] font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">
            Claude<span className="cms-wordmark-accent">-ON</span>{' '}
            <span className="text-[var(--cms-faint)]">Studio</span>
          </p>
          <p className="mt-1 text-[13px] text-[var(--cms-muted)]">The content editor</p>
        </div>
        {children}
      </div>
    </div>
  )
}

/* --------------------------------- sidebar --------------------------------- */

const railLink = (active: boolean) =>
  `flex items-center gap-2.5 rounded-[var(--cms-radius)] px-2.5 py-2 text-[13px] transition-colors ${
    active
      ? 'bg-[var(--cms-accent-soft)] font-medium text-[var(--cms-accent)] ring-1 ring-[var(--cms-accent-line)]'
      : 'text-[var(--cms-muted)] hover:bg-[var(--cms-sunken)] hover:text-[var(--cms-ink)]'
  }`

const railHeadingText = 'text-[10px] font-semibold tracking-[0.1em] text-[var(--cms-faint)] uppercase'
const railHeading = `mb-1.5 px-2.5 ${railHeadingText}`

/**
 * The pages in the shape the SITE has, not the order the store returns them in.
 *
 * A child sits under the page it answers beneath, because that is what an editor
 * is scanning for: the lesson inside the course, not the eleventh row of a flat
 * eighteen. A child whose parent is missing is listed at the top level rather
 * than hidden — a page you cannot see is a page you cannot fix.
 */
function pageTree(pages: PageSummary[]): { page: PageSummary; depth: number }[] {
  const byTitle = (a: PageSummary, b: PageSummary) => a.title.localeCompare(b.title)
  const known = new Set(pages.map((p) => p.slug))
  const roots = pages
    .filter((p) => !p.parent || !known.has(p.parent))
    // the front page first: it is where everyone starts
    .sort((a, b) => Number(b.slug === 'home') - Number(a.slug === 'home') || byTitle(a, b))

  const rows: { page: PageSummary; depth: number }[] = []
  for (const root of roots) {
    rows.push({ page: root, depth: 0 })
    for (const child of pages.filter((p) => p.parent === root.slug).sort(byTitle)) {
      rows.push({ page: child, depth: 1 })
    }
  }
  return rows
}

/** Long enough that scanning beats reading — below it a filter is furniture. */
const FILTER_FROM = 9

function Sidebar({
  user,
  counts,
  onNavigate,
}: {
  user: SessionUser
  counts: QueueCounts | null
  onNavigate?: () => void
}) {
  const { slug } = useParams()
  const { pathname } = useLocation()
  const [pages, setPages] = useState<PageSummary[]>([])
  const [filter, setFilter] = useState('')
  const can = (cap: string) => user.capabilities.includes(cap as never)

  useEffect(() => {
    if (!can('view_content')) return
    listPages().then(setPages, () => setPages([]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase()
    // a filtered list is deliberately flat: a match whose parent does not match
    // would otherwise be indented under a heading that is not on screen
    if (q) {
      return pages
        .filter((p) => p.title.toLowerCase().includes(q) || p.slug.includes(q))
        .sort((a, b) => a.title.localeCompare(b.title))
        .map((page) => ({ page, depth: 0 }))
    }
    return pageTree(pages)
  }, [pages, filter])

  // what needs THIS person: a reviewer sees the actionable number, an editor
  // their own sent-back work
  const badge = can('review') ? (counts?.actionable ?? 0) : (counts?.mine ?? 0)

  return (
    // the rail scrolls; the way out of the editor does not — "View the site"
    // should never be eighteen pages below the fold
    <div className="flex h-full flex-col">
      <nav className="cms-scroll flex-1 space-y-6 overflow-y-auto overscroll-contain p-3">
      {can('view_content') && (
        <div>
          <div className="mb-1.5 flex items-center justify-between px-2.5">
            <span className={railHeadingText}>Pages</span>
            {can('edit_content') && (
              <Link to="/admin/new" onClick={onNavigate} title="Create a page">
                <Button variant="quiet" size="sm" aria-label="Create a page">
                  <Plus size={14} />
                </Button>
              </Link>
            )}
          </div>

          {pages.length >= FILTER_FROM && (
            <label className="relative mb-1.5 block">
              <Search
                size={13}
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--cms-faint)]"
              />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder={`Find one of ${pages.length}…`}
                aria-label="Filter pages"
                className="w-full rounded-[var(--cms-radius)] border border-transparent bg-[var(--cms-sunken)] py-1.5 pr-2 pl-[1.85rem] text-[12px] text-[var(--cms-ink)] outline-none transition-colors placeholder:text-[var(--cms-faint)] focus:border-[var(--cms-accent)]"
              />
            </label>
          )}

          <ul className="space-y-px">
            {rows.map(({ page, depth }) => (
              <li key={page.slug}>
                <Link
                  to={`/admin/${page.slug}`}
                  onClick={onNavigate}
                  style={depth ? { paddingLeft: '1.3rem' } : undefined}
                  className={railLink(slug === page.slug && pathname.startsWith('/admin/'))}
                >
                  {depth ? (
                    <CornerDownRight size={13} className="shrink-0 opacity-45" />
                  ) : (
                    <FileText size={14} className="shrink-0 opacity-70" />
                  )}
                  <span className="min-w-0 flex-1 truncate">{pageLabel(page)}</span>
                  {!page.published && <Chip tone="hidden">Off</Chip>}
                </Link>
              </li>
            ))}
            {rows.length === 0 && (
              <li className="px-2.5 py-1.5 text-[12px] text-[var(--cms-faint)]">
                {pages.length === 0 ? 'No pages yet.' : 'No page matches that.'}
              </li>
            )}
          </ul>
        </div>
      )}

      {can('view_content') && (
        <div>
          <p className={railHeading}>Library</p>
          <Link
            to="/admin/blocks"
            onClick={onNavigate}
            className={railLink(pathname === '/admin/blocks')}
          >
            <LayoutGrid size={14} className="shrink-0 opacity-70" />
            <span className="flex-1">Blocks</span>
          </Link>
        </div>
      )}

      {can('view_content') && (
        <div>
          <p className={railHeading}>Site-wide</p>
          <ul className="space-y-px">
            <li>
              <Link to="/admin/nav" onClick={onNavigate} className={railLink(pathname === '/admin/nav')}>
                <Navigation size={14} className="shrink-0 opacity-70" />
                Site menu
              </Link>
            </li>
            <li>
              <Link
                to="/admin/footer"
                onClick={onNavigate}
                className={railLink(pathname === '/admin/footer')}
              >
                <PanelBottom size={14} className="shrink-0 opacity-70" />
                Site footer
              </Link>
            </li>
          </ul>
        </div>
      )}

      <div>
        <p className={railHeading}>Working</p>
        <ul className="space-y-px">
          {can('view_queue') && (
            <li>
              <Link
                to="/admin/review"
                onClick={onNavigate}
                className={railLink(pathname === '/admin/review')}
              >
                <Inbox size={14} className="shrink-0 opacity-70" />
                <span className="flex-1">Review</span>
                {badge > 0 && <Chip tone="warn">{badge}</Chip>}
              </Link>
            </li>
          )}
          {!can('view_queue') && can('edit_content') && (
            <li>
              <Link
                to="/admin/review"
                onClick={onNavigate}
                className={railLink(pathname === '/admin/review')}
              >
                <Inbox size={14} className="shrink-0 opacity-70" />
                <span className="flex-1">My changes</span>
                {badge > 0 && <Chip tone="warn">{badge}</Chip>}
              </Link>
            </li>
          )}
          {can('manage_users') && (
            <li>
              <Link
                to="/admin/people"
                onClick={onNavigate}
                className={railLink(pathname === '/admin/people')}
              >
                <Users size={14} className="shrink-0 opacity-70" />
                People
              </Link>
            </li>
          )}
          {can('view_activity') && (
            <li>
              <Link
                to="/admin/activity"
                onClick={onNavigate}
                className={railLink(pathname === '/admin/activity')}
              >
                <Activity size={14} className="shrink-0 opacity-70" />
                Activity
              </Link>
            </li>
          )}
          <li>
            <Link
              to="/admin/profile"
              onClick={onNavigate}
              className={railLink(pathname === '/admin/profile')}
            >
              <UserRound size={14} className="shrink-0 opacity-70" />
              Profile
            </Link>
          </li>
        </ul>
      </div>

      </nav>

      <div className="shrink-0 border-t border-[var(--cms-line)] p-2">
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2.5 rounded-[var(--cms-radius)] px-2.5 py-2 text-[13px] text-[var(--cms-muted)] transition-colors hover:bg-[var(--cms-sunken)] hover:text-[var(--cms-ink)]"
        >
          <ExternalLink size={14} className="shrink-0 opacity-70" />
          View the site
        </a>
      </div>
    </div>
  )
}

/* ---------------------------------- layout ---------------------------------- */

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { pref, resolved, cycle } = useCmsTheme()
  const [state, setState] = useState<'checking' | 'in' | 'out' | 'off'>('checking')
  const [user, setUser] = useState<SessionUser | null>(null)
  const [counts, setCounts] = useState<QueueCounts | null>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [drawer, setDrawer] = useState(false)

  // Dev only. A content save rewrites a file under content/, and the plugin
  // that watches it reloads every open client so the SITE shows the new words —
  // but "every open client" includes this one, which is usually the screen that
  // did the saving. A reload there throws away the half-typed field beside the
  // one just saved, the "Added" confirmation, and the count of what has landed.
  // The plugin marks its reload with a path (`CONTENT_RELOAD_PATH` in
  // scripts/cms-api.mjs); Vite's own client skips a reload whose path names an
  // `.html` page this tab is not on, so adding the suffix declines THAT reload
  // and leaves every other one — a real source edit — working.
  useEffect(() => {
    const hot = import.meta.hot
    if (!hot) return
    const decline = (payload: { path?: string; triggeredBy?: string }) => {
      // the plugin's own marked reload, and the bare one Vite sends beside it
      // for the same content write (it names neither a path nor a trigger;
      // every reload a source edit causes names one or the other)
      if (payload.path === '/__cms-content__' || (!payload.path && !payload.triggeredBy)) {
        payload.path = '/__cms-content__.html'
      }
    }
    hot.on('vite:beforeFullReload', decline)
    return () => hot.off('vite:beforeFullReload', decline)
  }, [])

  // the editor is never indexed
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex'
    document.head.appendChild(meta)
    return () => {
      document.head.removeChild(meta)
    }
  }, [])

  const check = useCallback(() => {
    getSession().then(
      ({ enabled, user: sessionUser }) => {
        setUser(sessionUser)
        setState(!enabled ? 'off' : sessionUser ? 'in' : 'out')
      },
      () => setState('off'),
    )
  }, [])

  useEffect(check, [check, pathname])

  // the badge follows the person around the editor
  useEffect(() => {
    if (state !== 'in') return
    getMyCounts().then(setCounts, () => setCounts(null))
  }, [state, pathname])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const result = await signIn(username, password).catch((err: Error) => ({
      ok: false as const,
      error: err.message,
      user: undefined,
    }))
    setBusy(false)
    if (!result.ok || !result.user) {
      setError(result.error ?? 'That name and password don’t match.')
      return
    }
    setPassword('')
    setUser(result.user)
    setState('in')
  }

  // one `.cms` root wraps every state, so the theme is decided in exactly one place
  const themeAttr = pref === 'auto' ? undefined : pref

  let body: ReactNode
  if (state === 'checking') {
    body = (
      <SignedOutFrame theme={resolved}>
        <p className="text-center text-[13px] text-[var(--cms-muted)]">One moment…</p>
      </SignedOutFrame>
    )
  } else if (state === 'off') {
    body = (
      <SignedOutFrame theme={resolved}>
        <Panel className="space-y-3 p-5">
          <p className="text-[14px] font-semibold text-[var(--cms-ink)]">
            The editor is switched off
          </p>
          <p className="text-[13px] leading-relaxed text-[var(--cms-muted)]">
            Content is saved to files in this project, so the editor runs alongside the local dev
            server.
          </p>
          <ol className="space-y-1 text-[13px] text-[var(--cms-muted)]">
            <li>
              1. Run <code className="font-[family-name:var(--cms-mono)]">npm run dev</code>
            </li>
            <li>
              2. Add <code className="font-[family-name:var(--cms-mono)]">ADMIN_PASSWORD=…</code> to{' '}
              <code className="font-[family-name:var(--cms-mono)]">.env.local</code>
            </li>
            <li>3. Restart the dev server</li>
          </ol>
        </Panel>
      </SignedOutFrame>
    )
  } else if (state === 'out') {
    body = (
      <SignedOutFrame theme={resolved}>
        <form onSubmit={submit}>
          <Panel className="space-y-4 p-5">
            <Field label="Name" hint="Your account name — or “owner” for the built-in account.">
              <Input
                autoFocus
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </Field>
            <Field label="Password">
              <Input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            {error && <Notice tone="error">{error}</Notice>}
            <Button type="submit" variant="primary" disabled={busy} className="w-full">
              {busy ? 'Checking…' : 'Sign in'}
            </Button>
          </Panel>
        </form>
      </SignedOutFrame>
    )
  } else if (user && user.capabilities.length === 0) {
    // an account whose roles were all removed has nowhere to be sent — a
    // guard that redirected anyway would spin; this is a page, not a loop
    body = (
      <SignedOutFrame theme={resolved}>
        <Panel className="space-y-3 p-5 text-center">
          <p className="text-[14px] font-semibold text-[var(--cms-ink)]">
            This account can’t reach anything
          </p>
          <p className="text-[13px] leading-relaxed text-[var(--cms-muted)]">
            Every role has been removed from “{user.name}”. Ask whoever manages accounts to give it
            one back.
          </p>
          <Button
            variant="secondary"
            onClick={async () => {
              await signOut().catch(() => {})
              setUser(null)
              setState('out')
            }}
          >
            <LogOut size={14} /> Sign out
          </Button>
        </Panel>
      </SignedOutFrame>
    )
  } else if (user) {
    body = (
      <>
        <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-3 border-b border-[var(--cms-line)] bg-[var(--cms-glass)] px-3 backdrop-blur-xl sm:px-4">
          <Button
            variant="quiet"
            size="sm"
            className="lg:hidden"
            aria-label="Menu"
            onClick={() => setDrawer((v) => !v)}
          >
            <Menu size={16} />
          </Button>

          <Link to="/admin" aria-label="Studio home">
            <Wordmark theme={resolved} />
          </Link>

          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle pref={pref} cycle={cycle} />
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex"
              title="View the site"
            >
              <Button variant="quiet" size="sm">
                <ExternalLink size={14} /> View site
              </Button>
            </a>
            <Link
              to="/admin/profile"
              className="hidden items-center gap-1.5 rounded-[var(--cms-radius)] px-2 py-1 text-[12px] text-[var(--cms-muted)] transition-colors hover:bg-[var(--cms-sunken)] hover:text-[var(--cms-ink)] sm:flex"
              title="Your profile"
            >
              <UserRound size={13} /> {user.name}
            </Link>
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                await signOut().catch(() => {})
                setUser(null)
                setState('out')
              }}
            >
              <LogOut size={14} /> Sign out
            </Button>
          </div>
        </header>

        <aside
          className={`fixed top-14 bottom-0 left-0 z-20 w-60 border-r border-[var(--cms-line)] bg-[var(--cms-glass)] backdrop-blur-xl transition-transform lg:translate-x-0 ${
            drawer ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <Sidebar user={user} counts={counts} onNavigate={() => setDrawer(false)} />
        </aside>

        {drawer && (
          <button
            type="button"
            aria-label="Close the menu"
            onClick={() => setDrawer(false)}
            className="fixed inset-0 top-14 z-10 bg-black/30 lg:hidden"
          />
        )}

        {/* The measure is the WORK's, not a document's: these screens are a list
            beside a rail, and a 64rem column left a third of a laptop empty while
            the list it held was still truncating its own words. Capped so the two
            columns cannot drift apart on a very wide display. */}
        <main className="px-4 pt-14 lg:pl-60">
          <div className="mx-auto max-w-[102rem] px-1 py-7 sm:px-5">{children}</div>
        </main>
      </>
    )
  }

  return (
    <SessionContext.Provider value={state === 'in' ? user : null}>
      <div className="cms min-h-screen" data-cms-theme={themeAttr}>
        {body}
      </div>
    </SessionContext.Provider>
  )
}
