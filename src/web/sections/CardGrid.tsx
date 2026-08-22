import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowUpRight } from 'lucide-react'
import type { SectionContent } from '@shared/content'
import { useRevealOn } from '@shared/reveal'
import TiltCard from '../../components/ui/TiltCard'

const COLS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
}

export default function CardGrid({ heading, lead, columns, hover, cards }: SectionContent['card_grid']) {
  const revealOn = useRevealOn()
  return (
    <div className="mx-auto w-full max-w-7xl px-6 py-6">
      {heading && <h3 className="font-display text-3xl font-medium text-ink">{heading}</h3>}
      {lead && <p className="mt-3 max-w-prose text-muted">{lead}</p>}

      <div className={`mt-8 grid gap-5 ${COLS[columns] ?? COLS[3]}`}>
        {cards.map((card, i) => {
          const external = /^https?:/.test(card.href)
          const body = (
            <>
              {card.icon && (
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-elevated text-2xl ring-1 ring-line">
                  {card.icon}
                </span>
              )}
              <h4 className="mt-5 font-display text-xl font-medium text-ink">{card.title}</h4>
              {card.body && <p className="mt-2 text-sm leading-relaxed text-muted">{card.body}</p>}
              {card.href && (
                <span className="mt-auto pt-5 text-faint transition-colors group-hover:text-coral">
                  <ArrowUpRight size={18} />
                </span>
              )}
            </>
          )

          const cls = `card group relative flex h-full flex-col rounded-3xl p-6 ${
            hover === 'lift' ? 'card-hover' : ''
          }`

          const card_ = card.href ? (
            external ? (
              <a href={card.href} target="_blank" rel="noreferrer" className={cls}>
                {body}
              </a>
            ) : (
              <Link to={card.href} className={cls}>
                {body}
              </Link>
            )
          ) : (
            <div className={cls}>{body}</div>
          )

          return (
            <motion.div
              key={`${card.title}-${i}`}
              initial={revealOn ? { opacity: 0, y: 20 } : false}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.6, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] }}
              className="h-full"
            >
              {hover === 'tilt' ? <TiltCard className="h-full">{card_}</TiltCard> : card_}
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}
