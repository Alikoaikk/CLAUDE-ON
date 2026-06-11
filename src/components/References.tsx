import { Bookmark, ArrowUpRight } from 'lucide-react'
import { motion } from 'motion/react'
import { references } from '../data/content'
import Collapse from './ui/Collapse'

export default function References() {
  return (
    <Collapse title="References" icon={<Bookmark size={18} className="text-muted" />}>
      <ul className="space-y-3">
        {references.map((ref, i) => (
          <motion.li
            key={ref.url}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 + i * 0.08, duration: 0.4 }}
          >
            <a
              href={ref.url}
              target="_blank"
              rel="noreferrer"
              className="group flex items-center gap-3 rounded-xl border border-line bg-white/[0.02] px-5 py-4 transition-all duration-300 hover:translate-x-1 hover:border-coral/35 hover:bg-coral/[0.05]"
            >
              <span className="font-mono text-xs text-coral">{String(i + 1).padStart(2, '0')}</span>
              <span className="font-medium text-ink">{ref.label}</span>
              <span className="text-sm text-faint">— open the bookmark on the Notion page</span>
              <ArrowUpRight size={16} className="ml-auto text-faint transition-colors group-hover:text-coral" />
            </a>
          </motion.li>
        ))}
      </ul>
    </Collapse>
  )
}
