import { Bookmark, ArrowUpRight } from 'lucide-react'
import { motion } from 'motion/react'
import type { SectionContent } from '@shared/content'
import { useRevealOn } from '@shared/reveal'
import Collapse from '../../components/ui/Collapse'

export default function ReferenceList({ heading, note, references }: SectionContent['reference_list']) {
  const revealOn = useRevealOn()
  return (
    <div className="mx-auto w-full max-w-7xl px-6 py-3">
      <Collapse title={heading} icon={<Bookmark size={18} className="text-muted" />}>
        <ul className="space-y-3">
          {references.map((ref, i) => (
            <motion.li
              key={`${ref.href}-${i}`}
              initial={revealOn ? { opacity: 0, x: -16 } : false}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 + i * 0.08, duration: 0.4 }}
            >
              <a
                href={ref.href}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center gap-3 rounded-xl border border-line bg-tint-1 px-5 py-4 transition-all duration-300 hover:translate-x-1 hover:border-coral/35 hover:bg-coral/[0.05]"
              >
                <span className="font-mono text-xs text-coral">{String(i + 1).padStart(2, '0')}</span>
                <span className="font-medium text-ink">{ref.label}</span>
                {note && <span className="text-sm text-faint">— {note}</span>}
                <ArrowUpRight
                  size={16}
                  className="ml-auto shrink-0 text-faint transition-colors group-hover:text-coral"
                />
              </a>
            </motion.li>
          ))}
        </ul>
      </Collapse>
    </div>
  )
}
