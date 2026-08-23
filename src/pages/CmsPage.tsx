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
import { Navigate } from 'react-router-dom'
import SectionList from '@shared/SectionList'
import { SECTION_REGISTRY } from '@shared/registry'
import { pageLabel, pagePath } from '@shared/routes'
import type { Page } from '@shared/content'
import { getNav, getPageAt, getPublishedPage } from '../data/cms'
import SubpageLayout from '../components/SubpageLayout'
import Footer from '../components/Footer'

/**
 * Put the page's own words in the tab and in a shared link.
 *
 * `metaTitle` wins over `title` when set — the words that read well as a
 * heading are often too long for a tab, and too bare for a search result.
 */
function usePageMeta(page: Page | null) {
  useEffect(() => {
    if (!page) return
    document.title = page.metaTitle?.trim() || page.title

    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'description'
      document.head.appendChild(meta)
    }
    meta.content = page.description
  }, [page])
}

/** The section stack, identical under either layout. */
function Sections({ page }: { page: Page }) {
  return <SectionList sections={page.sections} reveal={page.reveal !== false} />
}

export default function CmsPage({ parent, slug }: { parent?: string; slug: string }) {
  const page = getPageAt(parent, slug)
  const nav = getNav()
  usePageMeta(page)

  // an unpublished or missing page is not a page — fall through to the router's
  // catch-all rather than rendering an empty shell
  if (!page) return <Navigate to="/" replace />

  if (page.layout === 'lesson') {
    // The breadcrumb walks up by parent. A parent that is missing or
    // unpublished leaves the trail at the front page rather than pointing at a
    // link that cannot be followed.
    const up = page.parent ? getPublishedPage(page.parent) : null
    const crumbs = up
      ? [{ label: 'Home', to: '/' }, { label: pageLabel(up), to: pagePath(up) }]
      : [{ label: 'Home', to: '/' }]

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
