/**
 * The section edit screen: a live block that redraws as you type, above the
 * schema-driven form. The same form saves a section on a page or the site-wide
 * menu — the save action is a prop.
 */

import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import type { SectionType, StoredPage } from '@shared/content'
import { getPage, saveSection, setSectionVisible } from '@cms/api'
import { parseContent } from '@cms/content'
import { SECTION_FIELDS, isSectionType } from '@cms/fields'
import { Button, Chip, GroupLabel, Notice, Panel, Toggle } from '@cms/ui/chrome'
import SectionForm from '@cms/ui/SectionForm'
import LivePreview from '@cms/ui/LivePreview'

type Content = Record<string, unknown>

export default function SectionEditor() {
  const { slug = '', sectionId = '' } = useParams()
  const [page, setPage] = useState<StoredPage | null>(null)
  const [content, setContent] = useState<Content | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)

  const load = useCallback(() => {
    getPage(slug).then(
      (p) => {
        setPage(p)
        const section = p?.sections.find((s) => s.id === sectionId)
        if (section && content === null) setContent((section.content ?? {}) as Content)
      },
      (err: Error) => setError(err.message),
    )
  }, [slug, sectionId, content])

  useEffect(load, [load])

  if (error) return <Notice tone="error">{error}</Notice>
  if (!page || content === null) {
    return <p className="text-[13px] text-[var(--cms-muted)]">Opening…</p>
  }

  const section = page.sections.find((s) => s.id === sectionId)
  if (!section) return <Notice tone="error">That block isn’t on this page any more.</Notice>
  if (!isSectionType(section.type)) {
    return (
      <Notice tone="error">This page holds a block type the site doesn’t know: “{section.type}”.</Notice>
    )
  }

  const type = section.type as SectionType
  const meta = SECTION_FIELDS[type]
  // the editor runs the same validator the site runs
  const renders = parseContent(type, content) !== null

  async function save() {
    setBusy(true)
    setError(null)
    try {
      await saveSection(slug, sectionId, content)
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
      <Link
        to={`/admin/${slug}`}
        className="inline-flex items-center gap-1.5 text-[13px] text-[var(--cms-muted)] transition-colors hover:text-[var(--cms-ink)]"
      >
        <ArrowLeft size={14} /> {page.title}
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[19px] font-semibold text-[var(--cms-ink)]">{meta.label}</h1>
            {meta.sealed && <Chip>Fixed layout</Chip>}
            {!section.visible && <Chip tone="hidden">Hidden</Chip>}
            {section.visible && !renders && <Chip tone="warn">Not appearing</Chip>}
          </div>
          <p className="mt-0.5 max-w-2xl text-[13px] leading-relaxed text-[var(--cms-muted)]">
            {meta.description}
          </p>
        </div>

        <Toggle
          checked={section.visible}
          disabled={busy}
          onChange={(next) =>
            setSectionVisible(slug, sectionId, next).then(load, (err: Error) => setError(err.message))
          }
          onLabel="Showing"
          offLabel="Hidden"
        />
      </div>

      {section.visible && !renders && (
        <div className="mt-4">
          <Notice tone="error">
            This block is switched on but isn’t appearing on the page — it still needs something
            below. Fill that in and it will show up.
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
        <LivePreview type={type} content={content} height={460} />
      </div>

      <div className="mt-5">
        <div className="mb-1.5">
          <GroupLabel>What it says</GroupLabel>
        </div>
        <Panel className="p-4">
          <SectionForm
            fields={meta.fields}
            content={content}
            onChange={setContent}
            sealed={meta.sealed}
          />
        </Panel>
      </div>

      {/* the save bar stays reachable from anywhere in a long form */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--cms-line)] bg-[var(--cms-panel)] px-4 py-2.5 lg:pl-60">
        <div className="mx-auto flex max-w-5xl items-center gap-2">
          <Button variant="primary" disabled={busy} onClick={save}>
            {busy ? 'Saving…' : 'Save changes'}
          </Button>
          <Link to={`/admin/${slug}`}>
            <Button variant="quiet">Back to the page</Button>
          </Link>
          {saved && <span className="text-[12px] text-[var(--cms-ok)]">Saved</span>}
        </div>
      </div>
    </div>
  )
}
