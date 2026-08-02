import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LayoutGrid, Plus } from 'lucide-react'
import { listPages } from '@cms/api'
import type { PageSummary } from '@cms/types'
import { Button, Chip, Empty, Mono, Notice, Panel } from '@cms/ui/chrome'

export default function Dashboard() {
  const [pages, setPages] = useState<PageSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listPages().then(setPages, (err: Error) => setError(err.message))
  }, [])

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">
            Pages
          </h1>
          <p className="mt-1 text-[13px] text-[var(--cms-muted)]">
            Every page on the site. Open one to change what it says, or build a new one from blocks.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/admin/blocks">
            <Button variant="secondary">
              <LayoutGrid size={14} /> Browse blocks
            </Button>
          </Link>
          <Link to="/admin/new">
            <Button variant="primary">
              <Plus size={14} /> New page
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="mt-5">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {pages && pages.length === 0 && (
        <div className="mt-5">
          <Empty
            title="No pages yet"
            body="Create your first page and it appears here. New pages start switched off, so nothing goes live until you say so."
          />
        </div>
      )}

      {pages && pages.length > 0 && (
        <Panel className="mt-5 overflow-hidden">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--cms-line)] bg-[var(--cms-sunken)] text-[11px] font-semibold tracking-[0.06em] text-[var(--cms-faint)] uppercase">
                <th className="px-3 py-2 font-semibold">Page</th>
                <th className="hidden px-3 py-2 font-semibold sm:table-cell">Address</th>
                <th className="px-3 py-2 font-semibold">Status</th>
                <th className="px-3 py-2 text-right font-semibold">Blocks</th>
              </tr>
            </thead>
            <tbody>
              {pages.map((page) => (
                <tr
                  key={page.slug}
                  className="border-b border-[var(--cms-line)] last:border-0 hover:bg-[var(--cms-sunken)]"
                >
                  <td className="px-3 py-2">
                    <Link
                      to={`/admin/${page.slug}`}
                      className="font-medium text-[var(--cms-ink)] hover:text-[var(--cms-accent)] hover:underline"
                    >
                      {page.title}
                    </Link>
                    {page.description && (
                      <p className="mt-0.5 max-w-md truncate text-[12px] text-[var(--cms-faint)]">
                        {page.description}
                      </p>
                    )}
                  </td>
                  <td className="hidden px-3 py-2 sm:table-cell">
                    <Mono>{page.slug === 'home' ? '/' : `/${page.slug}`}</Mono>
                  </td>
                  <td className="px-3 py-2">
                    {page.published ? (
                      <Chip tone="live">On the site</Chip>
                    ) : (
                      <Chip tone="hidden">Off the site</Chip>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-[var(--cms-muted)]">
                    {page.sectionCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  )
}
