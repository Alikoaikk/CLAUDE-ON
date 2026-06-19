import type { ReactNode } from 'react'
import { ArrowUpRight, Quote } from 'lucide-react'
import type { NBlock } from '../data/content'
import Reveal from './ui/Reveal'
import CodeBlock from './ui/CodeBlock'
import Collapse from './ui/Collapse'
import InlineMd from './ui/InlineMd'

/** Renders synced Notion blocks with the site's design system. */

/* ---- heading helpers (shared with the section table-of-contents) ---- */

/** Strip Notion sync artifacts ("- ", stray "**", leading "#") from headings. */
export function cleanHeading(text: string): string {
  return (text ?? '')
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/^\s*#+\s*/, '')
    .replace(/^\s*[-*]\s+/, '')
    .trim()
}

function headingSlug(text: string): string {
  return (
    cleanHeading(text)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  )
}

export interface TocItem {
  id: string
  label: string
  level: 1 | 2
}

/** Deterministic, de-duplicated heading list — drives both anchors and the TOC. */
export function headingList(blocks: NBlock[]): TocItem[] {
  const seen = new Map<string, number>()
  const out: TocItem[] = []
  for (const b of blocks) {
    if (b.type !== 'heading_1' && b.type !== 'heading_2') continue
    const label = cleanHeading(b.text ?? '')
    if (!label) continue
    const base = headingSlug(b.text ?? '')
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    out.push({ id: n ? `${base}-${n}` : base, label, level: b.type === 'heading_1' ? 1 : 2 })
  }
  return out
}

function headingIdMap(blocks: NBlock[]): WeakMap<NBlock, string> {
  const map = new WeakMap<NBlock, string>()
  const seen = new Map<string, number>()
  for (const b of blocks) {
    if (b.type !== 'heading_1' && b.type !== 'heading_2') continue
    const label = cleanHeading(b.text ?? '')
    if (!label) continue
    const base = headingSlug(b.text ?? '')
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    map.set(b, n ? `${base}-${n}` : base)
  }
  return map
}

/* ---- list rendering ---- */

function List({ blocks, ordered }: { blocks: NBlock[]; ordered: boolean }) {
  const Tag = ordered ? 'ol' : 'ul'
  return (
    <Tag className="space-y-2.5">
      {blocks.map((b, i) => (
        <li key={i} className="flex items-start gap-3 leading-relaxed text-muted">
          {ordered ? (
            <span className="mt-0.5 font-mono text-sm text-coral">{String(i + 1).padStart(2, '0')}</span>
          ) : (
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral/70" />
          )}
          <span>
            <InlineMd text={b.text ?? ''} />
            {b.children && b.children.length > 0 && (
              <span className="mt-2 block">
                <Blocks blocks={b.children} nested />
              </span>
            )}
          </span>
        </li>
      ))}
    </Tag>
  )
}

/* ---- numbered stepper for a run of consecutive callouts ---- */

function StepCard({ b, n }: { b: NBlock; n: number }) {
  return (
    <div className="glass min-w-0 rounded-2xl p-6">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-coral to-peach font-mono text-sm font-semibold text-bg shadow-[0_4px_14px_rgba(217,119,87,0.35)]">
          {n}
        </span>
        {b.icon && <span className="text-xl leading-none">{b.icon}</span>}
        <h4 className="font-display text-lg font-medium text-ink">
          <InlineMd text={cleanHeading(b.text ?? '')} />
        </h4>
      </div>
      {b.children && b.children.length > 0 && (
        <div className="mt-4">
          <Blocks blocks={b.children} nested />
        </div>
      )}
    </div>
  )
}

/** Full-width vertical stepper. */
function Steps({ items }: { items: NBlock[] }) {
  return (
    <div className="space-y-4">
      {items.map((b, i) => (
        <StepCard key={i} b={b} n={i + 1} />
      ))}
    </div>
  )
}

/* ---- single block ---- */

function Block({ b, id }: { b: NBlock; id?: string }): ReactNode {
  switch (b.type) {
    case 'heading_1':
      return (
        <div id={id} className="scroll-mt-28 pt-8">
          <div className="flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-coral shadow-[0_0_12px_rgba(217,119,87,0.7)]" />
            <span className="h-px flex-1 bg-gradient-to-r from-coral/50 to-transparent" />
          </div>
          <h2 className="mt-4 font-display text-4xl font-semibold tracking-tight text-ink md:text-5xl">
            <InlineMd text={cleanHeading(b.text ?? '')} />
          </h2>
        </div>
      )
    case 'heading_2':
      return (
        <div id={id} className="scroll-mt-28 pt-4">
          <h3 className="font-display text-2xl font-medium tracking-tight text-ink md:text-3xl">
            <InlineMd text={cleanHeading(b.text ?? '')} />
          </h3>
          <span className="mt-3 block h-px w-20 bg-gradient-to-r from-coral to-transparent" />
        </div>
      )
    case 'heading_3':
      return (
        <h4 className="pt-2 font-display text-xl font-medium text-ink">
          <InlineMd text={cleanHeading(b.text ?? '')} />
        </h4>
      )
    case 'paragraph':
      return (
        <p className="max-w-prose leading-relaxed whitespace-pre-line text-muted">
          <InlineMd text={b.text ?? ''} />
        </p>
      )
    case 'quote':
      return (
        <blockquote className="flex items-start gap-4 rounded-2xl border-l-2 border-coral bg-coral/[0.05] px-6 py-5">
          <Quote size={18} className="mt-1 shrink-0 text-coral" />
          <p className="whitespace-pre-line text-muted italic">
            <InlineMd text={b.text ?? ''} />
          </p>
        </blockquote>
      )
    case 'code':
      return <CodeBlock code={b.text ?? ''} lang={b.lang} />
    case 'callout':
      return (
        <div className="glass rounded-2xl p-7">
          <div className="flex items-start gap-4">
            {b.icon && <span className="text-2xl">{b.icon}</span>}
            <div className="w-full space-y-4">
              <p className="leading-relaxed whitespace-pre-line text-ink">
                <InlineMd text={b.text ?? ''} />
              </p>
              {b.children && b.children.length > 0 && <Blocks blocks={b.children} nested />}
            </div>
          </div>
        </div>
      )
    case 'toggle':
      return (
        <Collapse title={cleanHeading(b.text ?? '')} nested>
          <Blocks blocks={b.children ?? []} nested />
        </Collapse>
      )
    case 'table':
      return (
        <div className="overflow-hidden rounded-xl border border-line">
          <table className="w-full text-left text-[15px] leading-relaxed">
            <tbody>
              {b.cells?.map((row, ri) => (
                <tr
                  key={ri}
                  className={
                    ri === 0
                      ? 'border-b border-line bg-white/[0.03] font-mono text-[11px] tracking-[0.2em] text-faint uppercase'
                      : 'border-b border-line/60 transition-colors last:border-0 hover:bg-coral/[0.06]'
                  }
                >
                  {row.map((cell, ci) => (
                    <td key={ci} className={`px-4 py-3.5 ${ri > 0 && ci === 0 ? 'font-medium text-ink' : 'text-muted'}`}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case 'bookmark':
    case 'child_page':
      return (
        <a
          href={b.url}
          target="_blank"
          rel="noreferrer"
          className="group flex items-center gap-3 rounded-xl border border-line bg-white/[0.02] px-5 py-4 transition-all duration-300 hover:translate-x-1 hover:border-coral/35 hover:bg-coral/[0.05]"
        >
          <span className="font-medium text-ink">
            {b.text || (b.url ? new URL(b.url).hostname.replace(/^www\./, '') : 'Link')}
          </span>
          <ArrowUpRight size={16} className="ml-auto text-faint transition-colors group-hover:text-coral" />
        </a>
      )
    case 'image':
      return (
        <figure className="overflow-hidden rounded-xl border border-line">
          <img src={b.url} alt={b.text || ''} loading="lazy" className="w-full" />
        </figure>
      )
    case 'divider':
      return <hr className="border-0 bg-gradient-to-r from-coral/40 via-line to-transparent" style={{ height: 1 }} />
    default:
      return null
  }
}

/* ---- top-level grouping + render ---- */

type Group =
  | NBlock
  | { type: 'list'; ordered: boolean; items: NBlock[] }
  | { type: 'steps'; items: NBlock[] }

export default function Blocks({ blocks, nested = false }: { blocks: NBlock[]; nested?: boolean }) {
  const idMap = nested ? null : headingIdMap(blocks)

  // group consecutive list items into a list, and runs of 2+ callouts into a stepper
  const groups: Group[] = []
  let calloutRun: NBlock[] = []
  const flushCallouts = () => {
    if (!calloutRun.length) return
    if (calloutRun.length >= 2) groups.push({ type: 'steps', items: calloutRun })
    else groups.push(calloutRun[0])
    calloutRun = []
  }

  for (const b of blocks) {
    if (b.type === 'callout') {
      calloutRun.push(b)
      continue
    }
    flushCallouts()

    const ordered = b.type === 'numbered_list_item'
    if (b.type === 'bulleted_list_item' || ordered || b.type === 'to_do') {
      const last = groups[groups.length - 1]
      if (last && (last as { type: string }).type === 'list' && (last as { ordered: boolean }).ordered === ordered) {
        ;(last as { items: NBlock[] }).items.push(b)
      } else {
        groups.push({ type: 'list', ordered, items: [b] })
      }
    } else {
      groups.push(b)
    }
  }
  flushCallouts()

  return (
    <div className={nested ? 'space-y-4' : 'space-y-7'}>
      {groups.map((g, i) => {
        let el: ReactNode = null
        if ((g as { type?: string }).type === 'list') {
          el = <List blocks={(g as { items: NBlock[] }).items} ordered={(g as { ordered: boolean }).ordered} />
        } else if ((g as { type?: string }).type === 'steps') {
          el = <Steps items={(g as { items: NBlock[] }).items} />
        } else {
          const b = g as NBlock
          el = <Block b={b} id={idMap?.get(b)} />
        }
        if (!el) return null
        return nested ? (
          <div key={i}>{el}</div>
        ) : (
          <Reveal key={i} y={16}>
            {el}
          </Reveal>
        )
      })}
    </div>
  )
}
