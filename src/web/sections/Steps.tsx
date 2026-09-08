import { motion } from 'motion/react'
import type { SectionContent } from '@shared/content'
import { BAND, useMotionOn } from './_tokens'
import InlineMd from '../../components/ui/InlineMd'

export default function Steps({ heading, lead, steps }: SectionContent['steps']) {
  const revealOn = useMotionOn()
  return (
    <div className={BAND.body}>
      {heading && <h3 className="font-display text-3xl font-medium text-ink">{heading}</h3>}
      {lead && (
        <p className="mt-3 max-w-prose text-muted">
          <InlineMd text={lead} />
        </p>
      )}

      <ol className="mt-10 space-y-px">
        {steps.map((step, i) => (
          <motion.li
            key={`${step.title}-${i}`}
            initial={revealOn ? { opacity: 0, x: -14 } : false}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.55, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="group flex gap-6 rounded-2xl border-b border-line/60 px-2 py-6 transition-colors last:border-0 hover:bg-coral/[0.04]"
          >
            <span className="mt-0.5 font-mono text-sm text-coral/70 tabular-nums transition-colors group-hover:text-coral">
              {String(i + 1).padStart(2, '0')}
            </span>
            <div className="min-w-0">
              <h4 className="font-display text-xl font-medium text-ink">{step.title}</h4>
              {step.body && (
                <p className="mt-2 leading-relaxed text-muted">
                  <InlineMd text={step.body} />
                </p>
              )}
            </div>
          </motion.li>
        ))}
      </ol>
    </div>
  )
}
