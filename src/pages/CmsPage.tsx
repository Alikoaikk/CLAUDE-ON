/**
 * Any page the CMS owns, rendered from its stored sections.
 *
 * The nav is a shared block — one row every page renders — so it is drawn here
 * rather than being copied into each page's section list.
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
    if (page) document.title = page.title
  }, [page])

  // an unpublished or missing page is not a page — fall through to the router's
  // catch-all rather than rendering an empty shell
  if (!page) return <Navigate to="/" replace />

  const NavComponent = SECTION_REGISTRY.nav.Component

  return (
    <>
      {nav && nav.type === 'nav' && <NavComponent {...nav.content} />}
      <main>
        <SectionList sections={page.sections} />
      </main>
      <Footer />
    </>
  )
}
