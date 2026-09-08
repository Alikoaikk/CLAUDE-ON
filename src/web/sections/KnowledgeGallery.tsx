import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowUpRight } from 'lucide-react'
import type { SectionContent } from '@shared/content'
import Reveal from '../../components/ui/Reveal'
import TiltCard from '../../components/ui/TiltCard'
import { BAND, useMotionOn } from './_tokens'

type Card = SectionContent['knowledge_gallery']['cards'][number]

function CardItem({ card, index }: { card: Card; index: number }) {
  const revealOn = useMotionOn()
  const external = /^https?:/.test(card.href)
  const inner = (
    <>
      <div className="flex items-start justify-between">
        <span
          className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-elevated text-3xl ring-1 ${
            card.startWith ? 'ring-coral/40' : 'ring-line'
          }`}
        >
          {card.icon}
        </span>
        <span className="flex items-center gap-3">
          {card.startWith && (
            <span className="rounded-full bg-coral/10 px-3 py-1 font-mono text-[10px] tracking-[0.2em] text-coral uppercase">
              start here
            </span>
          )}
          <span className="text-faint transition-colors duration-300 group-hover:text-coral">
            <ArrowUpRight size={20} />
          </span>
        </span>
      </div>
      <h3 className="mt-6 font-display text-2xl font-medium text-ink">{card.name}</h3>
      {card.blurb && <p className="mt-2 text-sm leading-relaxed text-muted">{card.blurb}</p>}
      {/* A finished guide says nothing: "Done" on every card is noise, and the
          mark is only worth the reader's attention when it warns them. */}
      {card.status !== 'Done' && (
        <span className="mt-auto flex items-center gap-2 pt-6 font-mono text-[10px] tracking-[0.2em] text-faint uppercase">
          <span className="h-1.5 w-1.5 rounded-full bg-coral/60" aria-hidden="true" />
          {card.status}
        </span>
      )}
    </>
  )

  const className = 'card card-hover group relative flex h-full flex-col rounded-3xl p-7'

  return (
    <motion.div
      initial={revealOn ? { opacity: 0, y: 22 } : false}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.6, delay: index * 0.07, ease: [0.22, 1, 0.36, 1] }}
      className="h-full"
    >
      <TiltCard className="h-full">
        {external ? (
          <a href={card.href} target="_blank" rel="noreferrer" className={className}>
            {inner}
          </a>
        ) : (
          <Link to={card.href || '/'} className={className}>
            {inner}
          </Link>
        )}
      </TiltCard>
    </motion.div>
  )
}

export default function KnowledgeGallery({
  dbLabel,
  startWithLabel,
  thenExploreLabel,
  cards,
}: SectionContent['knowledge_gallery']) {
  const startCards = cards.filter((c) => c.startWith)
  const restCards = cards.filter((c) => !c.startWith)

  return (
    <div className={BAND.body}>
      {dbLabel && (
        <Reveal className="mt-4">
          <p className="font-mono text-sm text-faint">
            <span className="text-coral">db</span> / {dbLabel} — {cards.length} pages
          </p>
        </Reveal>
      )}

      {startCards.length > 0 && (
        <>
          <Reveal className="mt-10">
            <p className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">{startWithLabel}</p>
          </Reveal>
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {startCards.map((card, i) => (
              <CardItem key={`${card.name}-${i}`} card={card} index={i} />
            ))}
          </div>
        </>
      )}

      {restCards.length > 0 && (
        <>
          <Reveal className="mt-12">
            <p className="font-mono text-[11px] tracking-[0.25em] text-faint uppercase">{thenExploreLabel}</p>
          </Reveal>
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {restCards.map((card, i) => (
              <CardItem key={`${card.name}-${i}`} card={card} index={i} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
