import { motion } from 'motion/react'
import type { SectionContent } from '@shared/content'
import Reveal from '../../components/ui/Reveal'
import { BAND, useMotionOn } from './_tokens'

export default function ProductsTable({ heading, columns, rows }: SectionContent['products_table']) {
  const revealOn = useMotionOn()
  return (
    <div className={BAND.body}>
      <Reveal>
        <div className="card rounded-3xl p-5 md:p-6">
          <h3 className="mb-6 flex items-center gap-3 font-display text-2xl font-medium text-ink">
            <span className="h-2 w-2 rounded-full bg-coral" /> {heading}
          </h3>
          <div className="overflow-hidden rounded-xl border border-line">
            <table className="w-full text-left text-[15px] leading-relaxed">
              <thead>
                <tr className="border-b border-line bg-tint-1 font-mono text-[11px] tracking-[0.2em] text-faint uppercase">
                  <th className="px-4 py-3 font-medium">{columns.index}</th>
                  <th className="px-4 py-3 font-medium">{columns.title}</th>
                  <th className="px-4 py-3 font-medium">{columns.where}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p, i) => (
                  <motion.tr
                    key={`${p.title}-${i}`}
                    initial={revealOn ? { opacity: 0, x: -12 } : false}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, margin: '-40px' }}
                    transition={{ delay: i * 0.05, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    className="group border-b border-line/60 transition-all duration-300 last:border-0 hover:bg-coral/[0.06]"
                  >
                    <td className="px-4 py-3.5 font-mono text-coral/70 transition-colors group-hover:text-coral">
                      {String(i + 1).padStart(2, '0')}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-ink">
                      <span className="inline-block transition-transform duration-300 group-hover:translate-x-1">
                        {p.title}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-muted">{p.where}</td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Reveal>
    </div>
  )
}
