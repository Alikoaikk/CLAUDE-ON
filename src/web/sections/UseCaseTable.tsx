import { motion } from 'motion/react'
import type { SectionContent } from '@shared/content'
import Reveal from '../../components/ui/Reveal'
import { BAND, useMotionOn } from './_tokens'
import InlineMd from '../../components/ui/InlineMd'

export default function UseCaseTable({ heading, columns, rows }: SectionContent['use_case_table']) {
  const revealOn = useMotionOn()
  return (
    <div className={BAND.body}>
      <Reveal delay={0.12}>
        <div className="card rounded-3xl p-5 md:p-6">
          <h3 className="mb-6 flex items-center gap-3 font-display text-2xl font-medium text-ink">
            <span className="h-2 w-2 rounded-full bg-peach" /> {heading}
          </h3>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-left text-[15px] leading-relaxed">
              <thead>
                <tr className="border-b border-line bg-tint-1 font-mono text-[11px] tracking-[0.2em] text-faint uppercase">
                  <th className="px-4 py-3 font-medium">{columns.want}</th>
                  <th className="px-4 py-3 font-medium">{columns.use}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u, i) => (
                  <motion.tr
                    key={`${u.want}-${i}`}
                    initial={revealOn ? { opacity: 0, x: 12 } : false}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, margin: '-40px' }}
                    transition={{ delay: i * 0.05, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    className="group border-b border-line/60 transition-all duration-300 last:border-0 hover:bg-coral/[0.06]"
                  >
                    <td className="px-4 py-3.5 text-muted transition-colors group-hover:text-ink">
                      <InlineMd text={u.want} />
                    </td>
                    <td className="px-4 py-3.5 font-medium text-code sm:whitespace-nowrap">
                      <span className="inline-block transition-transform duration-300 group-hover:translate-x-1">
                        <InlineMd text={u.use} />
                      </span>
                    </td>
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
