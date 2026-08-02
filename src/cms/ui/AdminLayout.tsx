/**
 * The gate and the shell.
 *
 * Everything under `/admin` renders inside this, so an unauthenticated visitor
 * gets the sign-in screen instead of any screen below — **including ones added
 * later, without each having to remember to check**.
 *
 * The shell is an application chrome, not a page: a fixed sidebar listing the
 * pages you work on, a thin top bar, and a scrolling work area. It shares no
 * tokens, type or motion with the public site.
 */

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ExternalLink, FileText, LogOut, Menu, Navigation, Plus } from 'lucide-react'
import { getSession, listPages, signIn, signOut } from '../api'
import type { PageSummary } from '../types'
import { Button, Chip, Field, Input, Notice, Panel } from './chrome'
import './admin.css'

function SignedOutFrame({ children }: { children: ReactNode }) {
  return (
    <div className="cms flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-[22rem]">
        <div className="mb-6 text-center">
          <p className="text-[15px] font-semibold text-[var(--cms-ink)]">Claude-ON</p>
          <p className="mt-0.5 text-[13px] text-[var(--cms-muted)]">Content editor</p>
        </div>
        {children}
      </div>
    </div>
  )
}

/** The pages list in the sidebar — the thing an editor navigates by. */
function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { slug } = useParams()
  const { pathname } = useLocation()
  const [pages, setPages] = useState<PageSummary[]>([])

  useEffect(() => {
    listPages().then(setPages, () => setPages([]))
  }, [pathname])

  const linkClass = (active: boolean) =>
    `flex items-center gap-2 rounded-[var(--cms-radius)] px-2 py-1.5 text-[13px] transition-colors ${
      active
        ? 'bg-[var(--cms-accent-soft)] font-medium text-[var(--cms-accent)]'
        : 'text-[var(--cms-muted)] hover:bg-[var(--cms-sunken)] hover:text-[var(--cms-ink)]'
    }`

  return (
    <nav className="flex h-full flex-col gap-5 overflow-y-auto p-3">
      <div>
        <div className="mb-1.5 flex items-center justify-between px-2">
          <span className="text-[11px] font-semibold tracking-[0.06em] text-[var(--cms-faint)] uppercase">
            Pages
          </span>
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
                className={linkClass(slug === page.slug)}
              >
                <FileText size={14} className="shrink-0 opacity-70" />
                <span className="min-w-0 flex-1 truncate">{page.title}</span>
                {!page.published && <Chip tone="hidden">Off</Chip>}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <p className="mb-1.5 px-2 text-[11px] font-semibold tracking-[0.06em] text-[var(--cms-faint)] uppercase">
          Site-wide
        </p>
        <Link to="/admin/nav" onClick={onNavigate} className={linkClass(pathname === '/admin/nav')}>
          <Navigation size={14} className="shrink-0 opacity-70" />
          Site menu
        </Link>
      </div>

      <a
        href="/"
        target="_blank"
        rel="noreferrer"
        className="mt-auto flex items-center gap-2 rounded-[var(--cms-radius)] px-2 py-1.5 text-[13px] text-[var(--cms-muted)] transition-colors hover:bg-[var(--cms-sunken)] hover:text-[var(--cms-ink)]"
      >
        <ExternalLink size={14} className="shrink-0 opacity-70" />
        View the site
      </a>
    </nav>
  )
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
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
      // no dev server ⇒ no write path at all
      () => setState('off'),
    )
  }, [])

  useEffect(check, [check, pathname])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    // returns state rather than redirecting: the error shows next to the field
    const result = await signIn(password).catch((err: Error) => ({ ok: false, error: err.message }))
    setBusy(false)
    if (!result.ok) {
      setError(result.error ?? 'That password is not right.')
      return
    }
    setPassword('')
    setState('in')
  }

  if (state === 'checking') {
    return (
      <SignedOutFrame>
        <p className="text-center text-[13px] text-[var(--cms-muted)]">One moment…</p>
      </SignedOutFrame>
    )
  }

  if (state === 'off') {
    return (
      <SignedOutFrame>
        <Panel className="space-y-3 p-5">
          <p className="text-[14px] font-semibold text-[var(--cms-ink)]">The editor is switched off</p>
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
  }

  if (state === 'out') {
    return (
      <SignedOutFrame>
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
  }

  return (
    <div className="cms min-h-screen">
      <header className="fixed inset-x-0 top-0 z-30 flex h-12 items-center gap-3 border-b border-[var(--cms-line)] bg-[var(--cms-panel)] px-3">
        <Button
          variant="quiet"
          size="sm"
          className="lg:hidden"
          aria-label="Pages"
          onClick={() => setDrawer((v) => !v)}
        >
          <Menu size={16} />
        </Button>

        <Link to="/admin" className="flex items-baseline gap-2">
          <span className="text-[14px] font-semibold text-[var(--cms-ink)]">Claude-ON</span>
          <span className="text-[12px] text-[var(--cms-faint)]">Content editor</span>
        </Link>

        <div className="ml-auto">
          <Button
            variant="quiet"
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

      {/* fixed sidebar on desktop, a drawer below lg */}
      <aside
        className={`fixed top-12 bottom-0 left-0 z-20 w-60 border-r border-[var(--cms-line)] bg-[var(--cms-panel)] transition-transform lg:translate-x-0 ${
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
          className="fixed inset-0 top-12 z-10 bg-black/25 lg:hidden"
        />
      )}

      <main className="px-4 pt-12 lg:pl-60">
        <div className="mx-auto max-w-5xl py-6">{children}</div>
      </main>
    </div>
  )
}
