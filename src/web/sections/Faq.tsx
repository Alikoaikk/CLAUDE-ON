import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Plus } from 'lucide-react'
import type { SectionContent } from '@shared/content'
import InlineMd from '../../components/ui/InlineMd'
import { BAND, EASE, VIEWPORT, useMotionOn } from './_tokens'
import { BandHeader } from './_kit'

/**
 * Questions and answers, deliberately *not* a stack of panels.
 *
 * `Collapse` was the obvious primitive and the wrong one here: it renders a
 * `.glass` card per row, and ten cards down a page turn a reference list into a
 * wall of furniture. So the rows are separated by nothing but a hairline rule —
 * the block reads as a document, which is what an FAQ is.
 *
 * They are never numbered either. A numbered marker asserts an order, and the
 * order of questions is an accident of whoever typed them.
 *
 * Open state is a single index — an accordion, one answer at a time — because
 * an FAQ is scanned, not read straight through, and every-row-open turns the
 * scannable list back into the slab it was trying not to be.
 */
export default function Faq({ heading, lead, items }: SectionContent['faq']) {
  const on = useMotionOn()
  const [open, setOpen] = useState<number | null>(null)

  return (
    <div className={BAND.body}>
      <BandHeader heading={heading} lead={lead} />

      <ul className={`max-w-3xl border-t border-line ${heading || lead ? 'mt-10' : ''}`}>
        {items.map((item, i) => {
          const isOpen = open === i
          return (
            <motion.li
              key={`${item.question}-${i}`}
              initial={on ? { opacity: 0, y: 14 } : false}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT}
              transition={{ duration: 0.5, delay: i * 0.05, ease: EASE }}
              className="border-b border-line"
            >
              <h4>
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${i}`}
                  className="group flex w-full items-start gap-5 py-5 text-left"
                >
                  <span
                    className={`font-display text-lg font-medium transition-colors md:text-xl ${
                      isOpen ? 'text-coral' : 'text-ink group-hover:text-coral'
                    }`}
                  >
                    {item.question}
                  </span>
                  <motion.span
                    aria-hidden
                    animate={{ rotate: isOpen ? 45 : 0 }}
                    transition={{ duration: on ? 0.35 : 0, ease: EASE }}
                    className={`mt-1 ml-auto shrink-0 transition-colors ${
                      isOpen ? 'text-coral' : 'text-faint group-hover:text-coral'
                    }`}
                  >
                    <Plus size={18} strokeWidth={1.75} />
                  </motion.span>
                </button>
              </h4>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    id={`faq-answer-${i}`}
                    role="region"
                    initial={on ? { height: 0, opacity: 0 } : false}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: on ? 0.45 : 0, ease: EASE }}
                    className="overflow-hidden"
                  >
                    <p className="max-w-prose pb-6 leading-relaxed text-muted">
                      <InlineMd text={item.answer} />
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          )
        })}
      </ul>
    </div>
  )
}
