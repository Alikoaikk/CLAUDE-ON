/**
 * The gate and the shell — "Studio".
 *
 * Everything under `/admin` renders inside this, so an unauthenticated visitor
 * gets the sign-in screen instead of any screen below — **including ones added
 * later, without each having to remember to check**.
 *
 * The shell is application chrome, not a page: a glass top bar carrying the
 * hologram mark and the wordmark, a fixed sidebar of the pages and the block
 * library, and a scrolling work area. It shares no tokens, type or motion with
 * the public site — but it wears the site's coral signature so the two read as
 * one product. Light/dark/system is the editor's own, decided here and applied
 * by `data-cms-theme` on the single `.cms` root.
 */

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  ExternalLink,
  FileText,
  LayoutGrid,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Navigation,
  Plus,
  Sun,
} from 'lucide-react'
import { getSession, listPages, signIn, signOut } from '../api'
import type { PageSummary } from '../types'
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

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { slug } = useParams()
  const { pathname } = useLocation()
  const [pages, setPages] = useState<PageSummary[]>([])

  useEffect(() => {
    listPages().then(setPages, () => setPages([]))
  }, [pathname])

  return (
    <nav className="flex h-full flex-col gap-6 overflow-y-auto p-3">
      <div>
        <div className="mb-1.5 flex items-center justify-between px-2.5">
          <span className={railHeadingText}>Pages</span>
          <Link to="/admin/new" onClick={onNavigate} title="Create a page">
            <Button variant="quiet" size="sm" aria-label="Create a page">
              <Plus size={14} />
            </Button>
          </Link>
        </div>

        <ul className="space-y-px">
          {pages.map((page) => (
            <li key={page.slug}>
              <Link
                to={`/admin/${page.slug}`}
                onClick={onNavigate}
                className={railLink(slug === page.slug && pathname.startsWith('/admin/'))}
              >
                <FileText size={14} className="shrink-0 opacity-70" />
                <span className="min-w-0 flex-1 truncate">{page.title}</span>
                {!page.published && <Chip tone="hidden">Off</Chip>}
              </Link>
            </li>
          ))}
          {pages.length === 0 && (
            <li className="px-2.5 py-1.5 text-[12px] text-[var(--cms-faint)]">No pages yet.</li>
          )}
        </ul>
      </div>

      <div>
        <p className={railHeading}>Library</p>
        <Link
          to="/admin/blocks"
          onClick={onNavigate}
          className={railLink(pathname === '/admin/blocks')}
        >
          <LayoutGrid size={14} className="shrink-0 opacity-70" />
          <span className="flex-1">Blocks</span>
          <span className="text-[11px] text-[var(--cms-faint)]">Add to any page</span>
        </Link>
      </div>

      <div>
        <p className={railHeading}>Site-wide</p>
        <Link
          to="/admin/nav"
          onClick={onNavigate}
          className={railLink(pathname === '/admin/nav')}
        >
          <Navigation size={14} className="shrink-0 opacity-70" />
          Site menu
        </Link>
      </div>

      <a
        href="/"
        target="_blank"
        rel="noreferrer"
        className="mt-auto flex items-center gap-2.5 rounded-[var(--cms-radius)] px-2.5 py-2 text-[13px] text-[var(--cms-muted)] transition-colors hover:bg-[var(--cms-sunken)] hover:text-[var(--cms-ink)]"
      >
        <ExternalLink size={14} className="shrink-0 opacity-70" />
        View the site
      </a>
    </nav>
  )
}

/* ---------------------------------- layout ---------------------------------- */

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { pref, resolved, cycle } = useCmsTheme()
  const [state, setState] = useState<'checking' | 'in' | 'out' | 'off'>('checking')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [drawer, setDrawer] = useState(false)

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
      ({ signedIn, enabled }) => setState(!enabled ? 'off' : signedIn ? 'in' : 'out'),
      () => setState('off'),
    )
  }, [])

  useEffect(check, [check, pathname])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const result = await signIn(password).catch((err: Error) => ({ ok: false, error: err.message }))
    setBusy(false)
    if (!result.ok) {
      setError(result.error ?? 'That password is not right.')
      return
    }
    setPassword('')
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
            <Field label="Password">
              <Input
                type="password"
                autoFocus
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
  } else {
    body = (
      <>
        <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-3 border-b border-[var(--cms-line)] bg-[var(--cms-glass)] px-3 backdrop-blur-xl sm:px-4">
          <Button
            variant="quiet"
            size="sm"
            className="lg:hidden"
            aria-label="Pages"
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
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                await signOut().catch(() => {})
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
          <Sidebar onNavigate={() => setDrawer(false)} />
        </aside>

        {drawer && (
          <button
            type="button"
            aria-label="Close the page list"
            onClick={() => setDrawer(false)}
            className="fixed inset-0 top-14 z-10 bg-black/30 lg:hidden"
          />
        )}

        <main className="px-4 pt-14 lg:pl-60">
          <div className="mx-auto max-w-5xl px-1 py-7 sm:px-4">{children}</div>
        </main>
      </>
    )
  }

  return (
    <div className="cms min-h-screen" data-cms-theme={themeAttr}>
      {body}
    </div>
  )
}
