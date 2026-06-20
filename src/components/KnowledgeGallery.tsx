import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowUpRight } from 'lucide-react'
import { knowledgeCards, knowledgeDbName } from '../data/content'
import StatusPill from './ui/StatusPill'
import Reveal from './ui/Reveal'
import TiltCard from './ui/TiltCard'

export default function KnowledgeGallery() {
  return (
    <>
      <Reveal className="mt-4">
        <p className="font-mono text-sm text-faint">
          <span className="text-coral">db</span> / {knowledgeDbName} — {knowledgeCards.length} pages
        </p>
      </Reveal>

      <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {knowledgeCards.map((card, i) => (
          <motion.div
            key={card.name}
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.6, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] }}
            className="h-full"
          >
            <TiltCard className="h-full">
              <Link
                to={card.path}
                className="card card-hover group relative flex h-full flex-col rounded-3xl p-7"
              >
                <div className="flex items-start justify-between">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-elevated text-3xl ring-1 ring-line">
                    {card.icon}
                  </span>
                  <span className="text-faint transition-colors duration-300 group-hover:text-coral">
                    <ArrowUpRight size={20} />
                  </span>
                </div>
                <h3 className="mt-6 font-display text-2xl font-medium text-ink">{card.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Open the hands-on guide for {card.name}.
                </p>
                <div className="mt-auto pt-7">
                  <StatusPill status={card.status} />
                </div>
              </Link>
            </TiltCard>
          </motion.div>
        ))}
      </div>
    </>
  )
}
