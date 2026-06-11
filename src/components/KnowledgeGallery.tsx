import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowUpRight } from 'lucide-react'
import { knowledgeCards, knowledgeDbName } from '../data/content'
import StatusPill from './ui/StatusPill'
import TiltCard from './ui/TiltCard'
import Reveal from './ui/Reveal'

export default function KnowledgeGallery() {
  return (
    <>
      <Reveal className="mt-4">
        <p className="font-mono text-sm text-faint">
          <span className="text-coral">db</span> / {knowledgeDbName} — {knowledgeCards.length} pages
        </p>
      </Reveal>

      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {knowledgeCards.map((card, i) => (
          <motion.div
            key={card.name}
            initial={{ opacity: 0, y: 44 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ type: 'spring', stiffness: 120, damping: 18, delay: i * 0.08 }}
          >
            <TiltCard className="h-full">
              <Link
                to={card.path}
                className="glass liquid relative flex h-full flex-col overflow-hidden rounded-2xl p-7 transition-colors duration-300 hover:border-coral/40"
              >
                {/* gradient sweep along the top edge on hover */}
                <span className="absolute inset-x-0 top-0 h-px scale-x-0 bg-gradient-to-r from-transparent via-coral to-transparent transition-transform duration-500 group-hover:scale-x-100" />

                <span className="text-4xl">{card.icon}</span>
                <h3 className="mt-5 font-display text-2xl font-medium text-ink">
                  {card.name}
                </h3>

                <div className="mt-auto flex items-center justify-between pt-7">
                  <StatusPill status={card.status} />
                  <span className="text-faint transition-all duration-300 group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:text-coral">
                    <ArrowUpRight size={18} />
                  </span>
                </div>
              </Link>
            </TiltCard>
          </motion.div>
        ))}
      </div>
    </>
  )
}
