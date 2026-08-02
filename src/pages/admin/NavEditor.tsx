/**
 * The site-wide menu.
 *
 * Stored apart from any page, so adding a second page doesn't mean copying the
 * menu into it and keeping two copies in step. The same schema-driven form as a
 * section — only the save action differs.
 */

import { useCallback, useEffect, useState } from 'react'
import type { StoredShared } from '@shared/content'
import { getNav, saveNav, setNavVisible } from '@cms/api'
import { parseContent } from '@cms/content'
import { SECTION_FIELDS } from '@cms/fields'
import { Button, Chip, GroupLabel, Notice, Panel, Toggle } from '@cms/ui/chrome'
import SectionForm from '@cms/ui/SectionForm'
import LivePreview from '@cms/ui/LivePreview'

type Content = Record<string, unknown>

const meta = SECTION_FIELDS.nav

export default function NavEditor() {
  const [nav, setNav] = useState<StoredShared | null>(null)
  const [content, setContent] = useState<Content | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)

  const load = useCallback(() => {
    getNav().then(
      (n) => {
        setNav(n)
        if (n && content === null) setContent((n.content ?? {}) as Content)
      },
      (err: Error) => setError(err.message),
    )
  }, [content])

  useEffect(load, [load])

  if (error) return <Notice tone="error">{error}</Notice>
  if (!nav || content === null) {
    return <p className="text-[13px] text-[var(--cms-muted)]">Opening…</p>
  }

  const renders = parseContent('nav', content) !== null

  async function save() {
    setBusy(true)
    setError(null)
    try {
      await saveNav(content)
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pb-16">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[19px] font-semibold text-[var(--cms-ink)]">Site menu</h1>
            {!nav.visible && <Chip tone="hidden">Hidden</Chip>}
            {nav.visible && !renders && <Chip tone="warn">Not appearing</Chip>}
          </div>
          <p className="mt-0.5 max-w-2xl text-[13px] leading-relaxed text-[var(--cms-muted)]">
            The bar at the top of <strong className="font-medium text-[var(--cms-ink)]">every</strong>{' '}
            page — changing it here changes it everywhere.
          </p>
        </div>

        <Toggle
          checked={nav.visible}
          disabled={busy}
          onChange={(next) => setNavVisible(next).then(load, (err: Error) => setError(err.message))}
          onLabel="Showing"
          offLabel="Hidden"
        />
      </div>

      {nav.visible && !renders && (
        <div className="mt-4">
          <Notice tone="error">
            The menu isn’t appearing — it needs at least one link with both words and a destination.
          </Notice>
        </div>
      )}

      {error && (
        <div className="mt-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      <div className="mt-5">
        <div className="mb-1.5">
          <GroupLabel>How it looks</GroupLabel>
        </div>
        <LivePreview type="nav" content={content} height={200} />
      </div>

      <div className="mt-5">
        <div className="mb-1.5">
          <GroupLabel>What it says</GroupLabel>
        </div>
        <Panel className="p-4">
          <SectionForm fields={meta.fields} content={content} onChange={setContent} />
        </Panel>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--cms-line)] bg-[var(--cms-panel)] px-4 py-2.5 lg:pl-60">
        <div className="mx-auto flex max-w-5xl items-center gap-2">
          <Button variant="primary" disabled={busy} onClick={save}>
            {busy ? 'Saving…' : 'Save changes'}
          </Button>
          {saved && <span className="text-[12px] text-[var(--cms-ok)]">Saved</span>}
        </div>
      </div>
    </div>
  )
}
