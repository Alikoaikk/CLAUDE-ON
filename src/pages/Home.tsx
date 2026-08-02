import CmsPage from './CmsPage'

/**
 * The front page, rendered from `content/pages/home.json` — every band on it is
 * a CMS section, editable at /admin.
 */
export default function Home() {
  return <CmsPage slug="home" />
}
