import { motion } from 'motion/react'
import { useCases } from '../data/content'
import Reveal from './ui/Reveal'

export default function UseCaseMatrix() {
  return (
    <Reveal delay={0.12} className="h-full">
      <div className="card h-full rounded-3xl p-5 md:p-6">
        <h3 className="mb-6 flex items-center gap-3 font-display text-2xl font-medium text-ink">
          <span className="h-2 w-2 rounded-full bg-peach" /> What Claude should I use for…
        </h3>
        <div className="overflow-hidden rounded-xl border border-line">
          <table className="w-full text-left text-[15px] leading-relaxed">
            <thead>
              <tr className="border-b border-line bg-white/[0.03] font-mono text-[11px] tracking-[0.2em] text-faint uppercase">
                <th className="px-4 py-3 font-medium">When I want to…</th>
                <th className="px-4 py-3 font-medium">Use</th>
              </tr>
            </thead>
            <tbody>
              {useCases.map((u, i) => (
                <motion.tr
                  key={u.want}
                  initial={{ opacity: 0, x: 12 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ delay: i * 0.05, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  className="group border-b border-line/60 transition-all duration-300 last:border-0 hover:bg-coral/[0.06]"
                >
                  <td className="px-4 py-3.5 text-muted transition-colors group-hover:text-ink">
                    {u.want}
                  </td>
                  <td className="px-4 py-3.5 font-medium whitespace-nowrap text-peach">
                    <span className="inline-block transition-transform duration-300 group-hover:translate-x-1">
                      {u.use}
                    </span>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Reveal>
  )
}
