import type { ReactNode } from 'react'
import { ArrowUpRight, Quote } from 'lucide-react'
import type { NBlock } from '../data/content'
import Reveal from './ui/Reveal'
import CodeBlock from './ui/CodeBlock'
import Collapse from './ui/Collapse'
import InlineMd from './ui/InlineMd'

/** Renders synced Notion blocks with the site's design system. */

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

function Block({ b }: { b: NBlock }): ReactNode {
  switch (b.type) {
    case 'heading_1':
    case 'heading_2':
      return (
        <div className="pt-6">
          <h2 className="font-display text-3xl font-medium tracking-tight text-ink md:text-4xl">
            <InlineMd text={b.text ?? ''} />
          </h2>
          <span className="mt-4 block h-px w-24 bg-gradient-to-r from-coral to-transparent" />
        </div>
      )
    case 'heading_3':
      return (
        <h3 className="pt-2 font-display text-xl font-medium text-ink">
          <InlineMd text={b.text ?? ''} />
        </h3>
      )
    case 'paragraph':
      return (
        <p className="leading-relaxed whitespace-pre-line text-muted">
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
        <Collapse title={b.text ?? ''} nested>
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

export default function Blocks({ blocks, nested = false }: { blocks: NBlock[]; nested?: boolean }) {
  // group consecutive list items into a single list
  const groups: (NBlock | { type: 'list'; ordered: boolean; items: NBlock[] })[] = []
  for (const b of blocks) {
    const ordered = b.type === 'numbered_list_item'
    if (b.type === 'bulleted_list_item' || ordered || b.type === 'to_do') {
      const last = groups[groups.length - 1]
      if (last && last.type === 'list' && (last as { ordered: boolean }).ordered === ordered) {
        ;(last as { items: NBlock[] }).items.push(b)
      } else {
        groups.push({ type: 'list', ordered, items: [b] })
      }
    } else {
      groups.push(b)
    }
  }

  return (
    <div className={nested ? 'space-y-4' : 'space-y-7'}>
      {groups.map((g, i) => {
        const el =
          g.type === 'list' ? (
            <List blocks={(g as { items: NBlock[] }).items} ordered={(g as { ordered: boolean }).ordered} />
          ) : (
            <Block b={g as NBlock} />
          )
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
