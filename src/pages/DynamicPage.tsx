import { useParams } from 'react-router-dom'
import SubpageLayout from '../components/SubpageLayout'
import NotionBlocks from '../components/NotionBlocks'
import BlankPage from './BlankPage'
import NotFoundPage from './NotFoundPage'
import { customPages } from '../data/content'

/**
 * Renders any page synced from the "what you need" database that doesn't
 * have a bespoke design — new Notion pages show up here automatically.
 */
export default function DynamicPage() {
  const { slug } = useParams()
  const page = slug ? customPages[slug] : undefined

  // The last thing asked about this address, and nothing answered. Redirecting
  // home used to hide that: a dead link looked like a working front page.
  if (!page) return <NotFoundPage />

  if (!page.blocks.length) {
    return (
      <BlankPage
        page={{
          slug: slug!,
          icon: page.icon,
          title: page.name,
          status: page.status,
          notionUrl: page.url,
          parent: 'home',
        }}
      />
    )
  }

  return (
    <SubpageLayout
      icon={page.icon}
      title={page.name}
      crumbs={[{ label: 'Claude-ON', to: '/' }]}
    >
      <NotionBlocks blocks={page.blocks} />
    </SubpageLayout>
  )
}
