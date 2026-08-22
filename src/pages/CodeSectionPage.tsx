import { useEffect, useState } from 'react'
import { useParams, Navigate, Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, List as ListIcon } from 'lucide-react'
import SubpageLayout from '../components/SubpageLayout'
import NotionBlocks from '../components/NotionBlocks'
import { headingList } from '../components/notionHeadings'
import InstallationInitPage, { InitHeaderLink } from '../components/InstallationInitPage'
import ModelsPage from '../components/ModelsPage'
import ModuleProgressCard from '../components/ModuleProgressCard'
import BlankPage from './BlankPage'
import { codeSectionBySlug, codeSections, claudeCode } from '../data/subpages'
import { scrollToTarget } from '../hooks/useLenis'

/** Highlights the heading currently nearest the top of the viewport. */
function useActiveHeading(ids: string[]): string | null {
  const [active, setActive] = useState<string | null>(ids[0] ?? null)
  useEffect(() => {
    if (!ids.length) return
    const seen = new Map<string, boolean>()
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting)
        const firstVisible = ids.find((id) => seen.get(id))
        if (firstVisible) setActive(firstVisible)
      },
      { rootMargin: '-96px 0px -65% 0px', threshold: 0 },
    )
    ids.forEach((id) => {
      const el = document.getElementById(id)
      if (el) obs.observe(el)
    })
    return () => obs.disconnect()
  }, [ids.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps
  return active
}

function Toc({ items }: { items: { id: string; label: string; level: 1 | 2 }[] }) {
  const active = useActiveHeading(items.map((i) => i.id))
  return (
    <nav aria-label="On this page" className="space-y-1">
      <p className="mb-3 flex items-center gap-2 font-mono text-[11px] tracking-[0.25em] text-faint uppercase">
        <ListIcon size={13} /> On this page
      </p>
      {items.map((it) => {
        const isActive = active === it.id
        return (
          <button
            key={it.id}
            type="button"
            onClick={() => scrollToTarget(`#${it.id}`)}
            className={`block w-full border-l-2 py-1.5 text-left text-sm transition-colors duration-200 ${
              it.level === 2 ? 'pl-6' : 'pl-4'
            } ${
              isActive
                ? 'border-coral text-coral'
                : 'border-line text-muted hover:border-faint hover:text-ink'
            }`}
          >
            {it.label}
          </button>
        )
      })}
    </nav>
  )
}

function SectionNav({ slug }: { slug: string }) {
  const withPages = codeSections.filter((s) => s.blocks.length && !/test/i.test(s.slug))
  const idx = withPages.findIndex((s) => s.slug === slug)
  const prev = idx > 0 ? withPages[idx - 1] : null
  const next = idx >= 0 && idx < withPages.length - 1 ? withPages[idx + 1] : null
  if (!prev && !next) return null

  return (
    <div className="mt-20 grid grid-cols-1 gap-4 border-t border-line pt-10 sm:grid-cols-2">
      {prev ? (
        <Link
          to={`/claude-code/${prev.slug}`}
          className="group card card-hover flex items-center gap-4 rounded-2xl p-5"
        >
          <ArrowLeft size={18} className="shrink-0 text-faint transition-all group-hover:-translate-x-0.5 group-hover:text-coral" />
          <span className="min-w-0">
            <span className="block font-mono text-[10px] tracking-[0.25em] text-faint uppercase">Previous</span>
            <span className="mt-1 flex items-center gap-2 truncate font-display text-ink">
              <span>{prev.icon}</span> {prev.name}
            </span>
          </span>
        </Link>
      ) : (
        <span className="hidden sm:block" />
      )}
      {next && (
        <Link
          to={`/claude-code/${next.slug}`}
          className="group card card-hover flex items-center gap-4 rounded-2xl p-5 text-right sm:justify-end"
        >
          <span className="min-w-0">
            <span className="block font-mono text-[10px] tracking-[0.25em] text-faint uppercase">Next</span>
            <span className="mt-1 flex items-center justify-end gap-2 truncate font-display text-ink">
              {next.name} <span>{next.icon}</span>
            </span>
          </span>
          <ArrowRight size={18} className="shrink-0 text-faint transition-all group-hover:translate-x-0.5 group-hover:text-coral" />
        </Link>
      )}
    </div>
  )
}

/**
 * Renders a Claude Code curriculum section from synced content.
 * Sections with no Notion page yet (table-only) or empty pages fall back to
 * the blank-page treatment; unknown slugs return to the Claude Code hub.
 */
export default function CodeSectionPage() {
  const { slug } = useParams()
  const section = slug ? codeSectionBySlug(slug) : undefined

  if (!section) return <Navigate to="/claude-code" replace />

  const crumbs = [
    { label: 'Claude-ON', to: '/' },
    { label: 'Claude code', to: '/claude-code' },
  ]

  // Models is curated in code (like Installation & Init), so its empty synced
  // blocks must not send it to the blank-page fallback.
  const isModels = section.slug === 'models'

  if (!section.blocks.length && !isModels) {
    return (
      <BlankPage
        page={{
          slug: section.slug,
          icon: section.icon,
          title: section.name,
          status: section.status ?? 'Not started',
          notionUrl: section.notionUrl ?? claudeCode.notionUrl,
          parent: 'claude-code',
        }}
      />
    )
  }

  // The Installation & Init page is curated in code as a short, simple
  // walkthrough (no TOC); every other section renders from synced Notion content.
  const isInstall = section.slug === 'installation-init'
  const toc = isInstall || isModels ? [] : headingList(section.blocks)

  return (
    <SubpageLayout
      icon={section.icon}
      title={isInstall ? 'Installation' : section.name}
      notionUrl={section.notionUrl ?? claudeCode.notionUrl}
      crumbs={crumbs}
      wide={toc.length > 1 || isModels}
      headerAction={isInstall ? <InitHeaderLink /> : undefined}
    >
      <div className={toc.length > 1 ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_13rem] lg:gap-16' : ''}>
        <div className="min-w-0">
          {isInstall ? (
            <InstallationInitPage />
          ) : isModels ? (
            <ModelsPage />
          ) : (
            <div className="space-y-8">
              <ModuleProgressCard moduleId={section.slug} />
              <NotionBlocks blocks={section.blocks} />
            </div>
          )}
          <SectionNav slug={section.slug} />
        </div>
        {toc.length > 1 && (
          <aside className="hidden lg:block">
            <div className="sticky top-28">
              <Toc items={toc} />
            </div>
          </aside>
        )}
      </div>
    </SubpageLayout>
  )
}
