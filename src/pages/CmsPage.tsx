/**
 * Any page the CMS owns, rendered from its stored sections.
 *
 * Two framings, chosen by the page's own `layout` property:
 *
 *   `site`   — the shared bar above the bands and the shared footer below.
 *              Nav and footer are drawn here as chrome rather than copied into
 *              every page's section list, so a wording change is made once.
 *   `lesson` — the reading layout: breadcrumb rail, the page's own header, a
 *              reading progress line. What used to require a hand-built
 *              component per curriculum page.
 *
 * Both render the SAME section stack. The layout decides what surrounds it,
 * never what is in it.
 */

import { useEffect } from 'react'
import SectionList from '@shared/SectionList'
import { SECTION_REGISTRY } from '@shared/registry'
import { HOME_SLUG, pageLabel, pagePath } from '@shared/routes'
import type { Page } from '@shared/content'
import { getNav, getPageAt, getPublishedPage } from '../data/cms'
import SubpageLayout from '../components/SubpageLayout'
import LessonToc, { type TocItem } from '../components/LessonToc'
import Footer from '../components/Footer'
import NotFoundPage from './NotFoundPage'

/** The words after every page's own title in the browser tab. */
const SITE_NAME = 'Claude-ON'

/** What `index.html` ships with — the front page keeps it rather than
 *  restating its own name twice. */
const HOME_TITLE = 'Claude-ON — The Claude Ecosystem, Mapped'

/**
 * Put the page's own words in the tab and in a shared link.
 *
 * `metaTitle` wins over `title` when set — the words that read well as a
 * heading are often too long for a tab, and too bare for a search result.
 *
 * Every title carries the site's name after it, so a tab among twenty tabs and
 * a shared link out of context both say where they came from. The front page is
 * the exception: it already names the site, and “Claude-ON — Claude-ON” is not
 * a title.
 */
function usePageMeta(page: Page | null) {
  useEffect(() => {
    if (!page) return
    const own = page.metaTitle?.trim()
    document.title = own
      ? `${own} — ${SITE_NAME}`
      : page.slug === HOME_SLUG
        ? HOME_TITLE
        : `${page.title} — ${SITE_NAME}`

    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'description'
      document.head.appendChild(meta)
    }
    meta.content = page.description
  }, [page])
}

/**
 * The chapters a lesson's "On this page" rail is built from.
 *
 * Only `section_intro` bands are chapters, and only one carrying an `anchorId`
 * is a destination — a link to a heading with no anchor would scroll nowhere.
 */
function tocItems(page: Page): TocItem[] {
  const items: TocItem[] = []
  for (const section of page.sections) {
    if (section.type !== 'section_intro') continue
    const id = section.content.anchorId.trim()
    if (!id) continue
    items.push({ id, title: section.content.title, chapter: section.content.chapter || undefined })
  }
  return items
}

/** The section stack, identical under either layout. */
function Sections({ page }: { page: Page }) {
  return <SectionList sections={page.sections} reveal={page.reveal !== false} />
}

export default function CmsPage({ parent, slug }: { parent?: string; slug: string }) {
  const page = getPageAt(parent, slug)
  const nav = getNav()
  usePageMeta(page)

  // an unpublished or missing page is not a page — say so, rather than
  // rendering an empty shell or quietly showing the front page instead
  if (!page) return <NotFoundPage />

  if (page.layout === 'lesson') {
    // The breadcrumb walks up by parent. A parent that is missing or
    // unpublished leaves the trail at the front page rather than pointing at a
    // link that cannot be followed.
    const up = page.parent ? getPublishedPage(page.parent) : null
    const crumbs = up
      ? [{ label: 'Home', to: '/' }, { label: pageLabel(up), to: pagePath(up) }]
      : [{ label: 'Home', to: '/' }]

    // the rail is the page's own opt-in, and one chapter is not a contents list
    const toc = page.showToc ? tocItems(page) : []

    // SubpageLayout draws the shared footer itself, so this layout adds none.
    return (
      <SubpageLayout
        icon={page.icon ?? '📄'}
        title={page.title}
        crumbs={crumbs}
        // the bands carry their own max-w-7xl container, so this layout adds
        // none — and matches its header to the same measure
        wide
        bare
        aside={toc.length >= 2 ? <LessonToc items={toc} /> : undefined}
      >
        <Sections page={page} />
      </SubpageLayout>
    )
  }

  const NavComponent = SECTION_REGISTRY.nav.Component

  return (
    <>
      {nav && nav.type === 'nav' && <NavComponent {...nav.content} />}
      <main>
        <Sections page={page} />
      </main>
      <Footer />
    </>
  )
}
