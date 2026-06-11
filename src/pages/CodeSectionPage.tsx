import { useParams, Navigate } from 'react-router-dom'
import SubpageLayout from '../components/SubpageLayout'
import NotionBlocks from '../components/NotionBlocks'
import BlankPage from './BlankPage'
import { codeSectionBySlug, claudeCode } from '../data/subpages'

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

  if (!section.blocks.length) {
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

  return (
    <SubpageLayout
      icon={section.icon}
      title={section.name}
      status={section.status ?? 'Not started'}
      notionUrl={section.notionUrl ?? claudeCode.notionUrl}
      crumbs={crumbs}
    >
      <NotionBlocks blocks={section.blocks} />
    </SubpageLayout>
  )
}
