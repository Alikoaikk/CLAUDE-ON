/**
 * The dashboard: "what needs you" first, personalised by capability, then the
 * site at a glance. It also answers "what happens when I save?" — which is not
 * the same answer for everybody, so the panel says whichever is true for the
 * person reading it. (spec §10.1)
 *
 * There is ONE dashboard, not five. A screen per role would be five screens to
 * keep in step, and a person holding two roles would need a sixth. Instead
 * every panel below states the capability it belongs to, so an account sees
 * exactly the panels its roles earn — and a Manager, who opens no page, still
 * lands somewhere useful rather than on an empty page with a heading.
 */

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Inbox, LayoutGrid, Navigation, PanelBottom, Plus, Users } from 'lucide-react'
import type { StoredShared } from '@shared/content'
import { pagePath } from '@shared/routes'
import { getFooter, getMyCounts, getNav, listPages, listPeople } from '@cms/api'
import type { PageSummary, PersonSummary, QueueCounts } from '@cms/types'
import { ROLE_LABELS, saveOutcomeSentence } from '@cms/roles'
import { Button, Chip, Empty, Mono, Notice, Panel } from '@cms/ui/chrome'
import { useSession } from '@cms/ui/session'

function Stat({ figure, label, tone }: { figure: number; label: string; tone?: 'warn' }) {
  return (
    <div className="px-5 py-4">
      <p
        className={`text-[26px] font-semibold tabular-nums ${
          tone === 'warn' && figure > 0 ? 'text-[var(--cms-warn)]' : 'text-[var(--cms-ink)]'
        }`}
      >
        {figure}
      </p>
      <p className="text-[12px] text-[var(--cms-muted)]">{label}</p>
    </div>
  )
}

function SiteWideCard({
  to,
  icon,
  title,
  body,
  block,
}: {
  to: string
  icon: React.ReactNode
  title: string
  body: string
  block: StoredShared | null | undefined
}) {
  return (
    <Link to={to} className="block">
      <Panel className="flex h-full items-start gap-3 p-4 transition-colors hover:border-[var(--cms-line-strong)]">
        <span className="mt-0.5 text-[var(--cms-faint)]">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5 text-[13px] font-medium text-[var(--cms-ink)]">
            {title}
            {block === null && <Chip tone="warn">Missing</Chip>}
            {block && !block.visible && <Chip tone="hidden">Hidden</Chip>}
            {block?.visible && <Chip tone="live">On every page</Chip>}
          </span>
          <span className="mt-0.5 block text-[12px] leading-relaxed text-[var(--cms-muted)]">{body}</span>
        </span>
      </Panel>
    </Link>
  )
}

export default function Dashboard() {
  const me = useSession()
  const [pages, setPages] = useState<PageSummary[] | null>(null)
  const [nav, setNav] = useState<StoredShared | null | undefined>(undefined)
  const [footer, setFooter] = useState<StoredShared | null | undefined>(undefined)
  const [counts, setCounts] = useState<QueueCounts | null>(null)
  const [people, setPeople] = useState<PersonSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const can = (cap: string) => me?.capabilities.includes(cap as never) ?? false

  useEffect(() => {
    // Ask only for what this account may read. Firing every request and
    // letting the refusals land would paint the screen with errors that are
    // not errors — a Manager not seeing pages is the design, not a fault.
    if (can('view_content')) {
      listPages().then(setPages, (err: Error) => setError(err.message))
      getNav().then((r) => setNav(r.block), () => setNav(null))
      getFooter().then((r) => setFooter(r.block), () => setFooter(null))
    }
    if (can('manage_users')) {
      listPeople().then((r) => setPeople(r.people), () => setPeople(null))
    }
    getMyCounts().then(setCounts, () => setCounts(null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const totalSections = (pages ?? []).reduce((sum, p) => sum + p.sectionCount, 0)
  const hiddenSections = (pages ?? []).reduce((sum, p) => sum + p.hiddenCount, 0)
  const outcome = me ? saveOutcomeSentence(me) : null

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">
            {me ? `Hello, ${me.name}` : 'Studio'}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[var(--cms-muted)]">
            <span>
              {can('view_content')
                ? 'The site at a glance — and whatever is waiting for you.'
                : 'Whatever is waiting for you.'}
            </span>
            {/* which hat you are wearing: two accounts see two different
                dashboards, and this says why */}
            {me?.roles.map((role) => (
              <Chip key={role} tone="info">
                {ROLE_LABELS[role]}
              </Chip>
            ))}
          </p>
        </div>
        {can('edit_content') && (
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
        )}
      </div>

      {error && (
        <div className="mt-5">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {/* ------------------------- what needs you ------------------------- */}
      {counts && (counts.actionable > 0 || counts.mine > 0 || (!can('review') && can('view_queue') && counts.submittedTotal > 0)) && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {can('review') && counts.actionable > 0 && (
            <Link to="/admin/review" className="block">
              <Panel className="flex items-center gap-3 border-[var(--cms-accent-line)] p-4 transition-colors hover:border-[var(--cms-accent)]">
                <Inbox size={18} className="text-[var(--cms-accent)]" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium text-[var(--cms-ink)]">
                    {counts.actionable} {counts.actionable === 1 ? 'change is' : 'changes are'} waiting
                    for your decision
                  </span>
                  <span className="text-[12px] text-[var(--cms-muted)]">
                    Open Review to approve or send back.
                  </span>
                </span>
              </Panel>
            </Link>
          )}
          {/* a Manager sees WHAT is waiting and WHO wrote it, and decides none
              of it — so the card says "waiting", never "for your decision" */}
          {!can('review') && can('view_queue') && counts.submittedTotal > 0 && (
            <Link to="/admin/review" className="block">
              <Panel className="flex items-center gap-3 p-4 transition-colors hover:border-[var(--cms-line-strong)]">
                <Inbox size={18} className="text-[var(--cms-faint)]" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium text-[var(--cms-ink)]">
                    {counts.submittedTotal} {counts.submittedTotal === 1 ? 'change is' : 'changes are'}{' '}
                    waiting for a decision
                  </span>
                  <span className="text-[12px] text-[var(--cms-muted)]">
                    You can read them and see who wrote them. An Authorizer or a Super User decides.
                  </span>
                </span>
              </Panel>
            </Link>
          )}

          {counts.mine > 0 && (
            <Link to="/admin/review" className="block">
              <Panel className="flex items-center gap-3 p-4 transition-colors hover:border-[var(--cms-line-strong)]">
                <Inbox size={18} className="text-[var(--cms-faint)]" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium text-[var(--cms-ink)]">
                    You have {counts.mine} unapproved {counts.mine === 1 ? 'change' : 'changes'}
                  </span>
                  <span className="text-[12px] text-[var(--cms-muted)]">
                    Drafts, submissions and sent-back work, all in Review.
                  </span>
                </span>
              </Panel>
            </Link>
          )}
        </div>
      )}

      {outcome && (
        <p className="mt-4 max-w-3xl text-[12px] leading-relaxed text-[var(--cms-faint)]">
          {outcome}
        </p>
      )}

      {/* ---- an account that looks after people rather than pages ---- */}
      {can('manage_users') && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Link to="/admin/people" className="block">
            <Panel className="flex h-full items-start gap-3 p-4 transition-colors hover:border-[var(--cms-line-strong)]">
              <Users size={16} className="mt-0.5 text-[var(--cms-faint)]" />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium text-[var(--cms-ink)]">
                  {people === null
                    ? 'Accounts'
                    : `${people.length} ${people.length === 1 ? 'account' : 'accounts'}`}
                  {people && people.some((p) => !p.active) && (
                    <>
                      {' '}
                      <Chip tone="hidden">
                        {people.filter((p) => !p.active).length} switched off
                      </Chip>
                    </>
                  )}
                </span>
                <span className="mt-0.5 block text-[12px] leading-relaxed text-[var(--cms-muted)]">
                  Add people, switch them off, change passwords.
                </span>
              </span>
            </Panel>
          </Link>

          {can('view_activity') && (
            <Link to="/admin/activity" className="block">
              <Panel className="flex h-full items-start gap-3 p-4 transition-colors hover:border-[var(--cms-line-strong)]">
                <Activity size={16} className="mt-0.5 text-[var(--cms-faint)]" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium text-[var(--cms-ink)]">
                    The activity log
                  </span>
                  <span className="mt-0.5 block text-[12px] leading-relaxed text-[var(--cms-muted)]">
                    Every edit, decision and sign-in, with a name on each line.
                  </span>
                </span>
              </Panel>
            </Link>
          )}
        </div>
      )}

      {/* An account that opens no page still needs to know where it stands. */}
      {!can('view_content') && counts !== null && counts.submittedTotal === 0 && (
        <div className="mt-5">
          <Empty
            title="Nothing is waiting"
            body={
              can('manage_users')
                ? 'No change is waiting for a decision right now. Accounts and the activity log are in the menu on the left.'
                : 'No change is waiting for a decision right now.'
            }
          />
        </div>
      )}

      {/* ------------------------- the site at a glance ------------------------- */}
      {can('view_content') && pages && (
        <Panel className="mt-5 grid grid-cols-3 divide-x divide-[var(--cms-line)]">
          <Stat figure={pages.length} label={pages.length === 1 ? 'page' : 'pages'} />
          <Stat
            figure={totalSections}
            label={totalSections === 1 ? 'block across the site' : 'blocks across the site'}
          />
          {/* the health check: hidden blocks are kept, not deleted — but if
              this number surprises you, something is off */}
          <Stat
            figure={hiddenSections}
            label={hiddenSections === 1 ? 'block hidden' : 'blocks hidden'}
            tone="warn"
          />
        </Panel>
      )}

      {can('view_content') && pages && pages.length === 0 && (
        <div className="mt-5">
          <Empty
            title="No pages yet"
            body="Create your first page and it appears here. New pages start switched off, so nothing goes live until you say so."
          />
        </div>
      )}

      {can('view_content') && pages && pages.length > 0 && (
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
                    <Mono>{pagePath(page)}</Mono>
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
                    {page.hiddenCount > 0 && (
                      <span className="text-[var(--cms-warn)]"> · {page.hiddenCount} hidden</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {can('view_content') && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <SiteWideCard
            to="/admin/nav"
            icon={<Navigation size={16} />}
            title="Site menu"
            body="The floating bar at the top. One edit changes every page."
            block={nav}
          />
          <SiteWideCard
            to="/admin/footer"
            icon={<PanelBottom size={16} />}
            title="Site footer"
            body="The closing band at the bottom. One edit changes every page."
            block={footer}
          />
        </div>
      )}
    </div>
  )
}
