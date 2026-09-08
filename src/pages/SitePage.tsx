import { useParams } from 'react-router-dom'
import { getPageAt } from '../data/cms'
import CmsPage from './CmsPage'
import DynamicPage from './DynamicPage'

/**
 * The generic route: any published CMS page answers at its own address.
 *
 * One segment is a top-level page; two are a page sitting under a parent. A
 * page that names a parent answers ONLY at `/<parent>/<slug>` — asking through
 * `getPageAt` rather than by slug alone is what enforces that, so a lesson
 * cannot also turn up at the top level under a second URL.
 *
 * The CMS is asked first; slugs it does not own fall through to the retired
 * Notion mirror, which keeps every old URL working. When nothing answers at
 * all the mirror renders the not-found page — it used to redirect home, which
 * made a dead link look like a working front page.
 */
export default function SitePage() {
  const { parent, slug = '' } = useParams()
  if (getPageAt(parent, slug)) return <CmsPage parent={parent} slug={slug} />
  return <DynamicPage />
}
