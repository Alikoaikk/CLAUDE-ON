import { motion } from 'motion/react'
import { products } from '../data/content'
import Reveal from './ui/Reveal'

export default function ProductsOverview() {
  return (
    <Reveal className="h-full">
      <div className="card h-full rounded-3xl p-6 md:p-8">
        <h3 className="mb-6 flex items-center gap-3 font-display text-2xl font-medium text-ink">
          <span className="h-2 w-2 rounded-full bg-coral" /> Claude Products Overview
        </h3>
        <div className="overflow-hidden rounded-xl border border-line">
          <table className="w-full text-left text-[15px] leading-relaxed">
            <thead>
              <tr className="border-b border-line bg-white/[0.03] font-mono text-[11px] tracking-[0.2em] text-faint uppercase">
                <th className="px-4 py-3 font-medium">#</th>
                <th className="px-4 py-3 font-medium">Page Title</th>
                <th className="px-4 py-3 font-medium">Where</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p, i) => (
                <motion.tr
                  key={p.n}
                  initial={{ opacity: 0, x: -12 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ delay: i * 0.05, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  className="group border-b border-line/60 transition-all duration-300 last:border-0 hover:bg-coral/[0.06]"
                >
                  <td className="px-4 py-3.5 font-mono text-coral/70 transition-colors group-hover:text-coral">
                    {String(p.n).padStart(2, '0')}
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
  )
}
