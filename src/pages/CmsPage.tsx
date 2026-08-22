/**
 * Any page the CMS owns, rendered from its stored sections.
 *
 * The nav and footer are shared blocks — one row every page renders — so they
 * are drawn here as chrome (nav above <main>, footer below it as its own
 * landmark) rather than being copied into each page's section list.
 */

import { useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import SectionList from '@shared/SectionList'
import { SECTION_REGISTRY } from '@shared/registry'
import { getNav, getPublishedPage } from '../data/cms'
import Footer from '../components/Footer'

export default function CmsPage({ slug }: { slug: string }) {
  const page = getPublishedPage(slug)
  const nav = getNav()

  useEffect(() => {
    if (!page) return
    document.title = page.title
    // the page's description is its search-result sentence
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'description'
      document.head.appendChild(meta)
    }
    meta.content = page.description
  }, [page])

  // an unpublished or missing page is not a page — fall through to the router's
  // catch-all rather than rendering an empty shell
  if (!page) return <Navigate to="/" replace />

  const NavComponent = SECTION_REGISTRY.nav.Component

  return (
    <>
      {nav && nav.type === 'nav' && <NavComponent {...nav.content} />}
      <main>
        <SectionList sections={page.sections} reveal={page.reveal !== false} />
      </main>
      <Footer />
    </>
  )
}
