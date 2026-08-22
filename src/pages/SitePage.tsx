import { useParams } from 'react-router-dom'
import { getPublishedPage } from '../data/cms'
import CmsPage from './CmsPage'
import DynamicPage from './DynamicPage'

/**
 * The generic route: any published CMS page answers at `/<slug>`.
 *
 * The CMS is the source of truth, so it is asked first; slugs it does not own
 * fall through to the retired Notion mirror (`DynamicPage`), which keeps every
 * old URL working and redirects home when nothing answers at all.
 */
export default function SitePage() {
  const { slug = '' } = useParams()
  if (getPublishedPage(slug)) return <CmsPage slug={slug} />
  return <DynamicPage />
}
