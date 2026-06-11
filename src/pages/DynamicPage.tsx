import { useParams, Navigate } from 'react-router-dom'
import SubpageLayout from '../components/SubpageLayout'
import NotionBlocks from '../components/NotionBlocks'
import BlankPage from './BlankPage'
import { customPages } from '../data/content'

/**
 * Renders any page synced from the "what you need" database that doesn't
 * have a bespoke design — new Notion pages show up here automatically.
 */
export default function DynamicPage() {
  const { slug } = useParams()
  const page = slug ? customPages[slug] : undefined

  if (!page) return <Navigate to="/" replace />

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
      status={page.status}
      notionUrl={page.url}
      crumbs={[{ label: 'Claude-ON', to: '/' }]}
    >
      <NotionBlocks blocks={page.blocks} />
    </SubpageLayout>
  )
}
