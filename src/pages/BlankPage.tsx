import { motion } from 'motion/react'
import { ArrowUpRight, FileText } from 'lucide-react'
import SubpageLayout from '../components/SubpageLayout'
import type { BlankPage as BlankPageData } from '../data/subpages'

/** Pages that exist in Notion but have no content yet ("Not started"). */
export default function BlankPage({ page }: { page: BlankPageData }) {
  const crumbs =
    page.parent === 'claude-code'
      ? [
          { label: 'Claude-ON', to: '/' },
          { label: 'Claude code', to: '/claude-code' },
        ]
      : [{ label: 'Claude-ON', to: '/' }]

  return (
    <SubpageLayout
      icon={page.icon}
      title={page.title}
      status={page.status}
      notionUrl={page.notionUrl}
      crumbs={crumbs}
    >
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="glass relative overflow-hidden rounded-3xl p-12 text-center md:p-20"
      >
        <div className="glow-blob animate-float-slow top-[-60%] left-[25%] h-[30vmax] w-[30vmax] bg-coral/10" />

        <motion.div
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
          className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border border-line bg-white/[0.04]"
        >
          <FileText size={30} className="text-faint" />
        </motion.div>

        <h2 className="relative mt-8 font-display text-3xl font-medium text-ink">
          This page is still blank in Notion
        </h2>
        <p className="relative mx-auto mt-4 max-w-md text-muted">
          The "{page.title}" page exists in the knowledge base but its notes haven't been written
          yet. Once the Notion page gets content, it can be mirrored here.
        </p>

        <a
          href={page.notionUrl}
          target="_blank"
          rel="noreferrer"
          className="relative mt-9 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-coral to-peach px-6 py-3 text-sm font-semibold text-bg transition-transform hover:scale-105"
        >
          Write it in Notion <ArrowUpRight size={16} />
        </a>
      </motion.div>
    </SubpageLayout>
  )
}
