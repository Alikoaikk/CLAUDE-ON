import { useState } from 'react'
import { motion } from 'motion/react'
import { Lightbulb, Image as ImageIcon, Sparkles, CircleHelp, Wrench } from 'lucide-react'
import { ideas } from '../data/content'
import Collapse from './ui/Collapse'
import TagChip from './ui/TagChip'
import Lightbox from './ui/Lightbox'

export default function IdeasToDo() {
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null)

  return (
    <>
      <Collapse title="Ideas to do" icon={<Lightbulb size={18} className="text-muted" />}>
        <div className="space-y-10">
          {/* Some Tags */}
          <div>
            <h4 className="mb-4 flex items-center gap-2 font-display text-xl font-medium text-ink">
              <Sparkles size={16} className="text-coral" /> Some Tags
            </h4>
            <div className="flex flex-wrap gap-3">
              {ideas.tags.map((tag, i) => (
                <TagChip key={tag} label={tag} index={i} />
              ))}
            </div>
          </div>

          {/* Skills */}
          <div>
            <h4 className="mb-4 flex items-center gap-2 font-display text-xl font-medium text-ink">
              <Wrench size={16} className="text-coral" /> Some MCP and github Skills should be added
            </h4>
            <ul className="space-y-2.5">
              {ideas.skills.map((skill, i) => (
                <motion.li
                  key={skill}
                  initial={{ opacity: 0, x: -14 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.07, duration: 0.45 }}
                  className="flex items-start gap-3 text-muted"
                >
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral/70" />
                  {skill}
                </motion.li>
              ))}
            </ul>
          </div>

          {/* Questions */}
          <div>
            <h4 className="mb-4 flex items-center gap-2 font-display text-xl font-medium text-ink">
              <CircleHelp size={16} className="text-coral" /> Questions In mind
            </h4>
            <ol className="space-y-2.5">
              {ideas.questions.map((q, i) => (
                <motion.li
                  key={q}
                  initial={{ opacity: 0, x: -14 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.07, duration: 0.45 }}
                  className="flex items-start gap-3 text-muted"
                >
                  <span className="font-mono text-sm text-coral">{i + 1}.</span> {q}
                </motion.li>
              ))}
            </ol>
          </div>

          {/* Agentic transformation callout */}
          <div className="rounded-2xl border border-line bg-white/[0.03] p-7">
            <div className="flex items-start gap-4">
              <span className="text-2xl">{ideas.callout.icon}</span>
              <div className="w-full">
                <p className="font-display text-xl font-medium text-ink">{ideas.callout.title}</p>
                <p className="mt-4 text-muted">
                  - {ideas.callout.vibe}{' '}
                  <motion.span
                    initial={{ backgroundSize: '0% 2px' }}
                    whileInView={{ backgroundSize: '100% 2px' }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.5, duration: 0.8, ease: 'easeOut' }}
                    className="font-mono font-semibold text-red-400 [background:linear-gradient(currentColor,currentColor)_no-repeat_left_60%]"
                  >
                    {ideas.callout.vibeRed}
                  </motion.span>
                </p>
                <p className="mt-5 text-ink">- {ideas.callout.realIntro}</p>
                <ol className="mt-4 grid grid-cols-1 gap-x-10 gap-y-2 md:grid-cols-2">
                  {ideas.callout.steps.map((step, i) => (
                    <motion.li
                      key={step}
                      initial={{ opacity: 0, y: 12 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: '-30px' }}
                      transition={{ delay: i * 0.05, duration: 0.4 }}
                      className="flex items-baseline gap-3 text-muted"
                    >
                      <span className="font-mono text-xs text-coral">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      {step}
                    </motion.li>
                  ))}
                </ol>
              </div>
            </div>
          </div>

          {/* Images */}
          <Collapse title="Images" icon={<ImageIcon size={16} className="text-muted" />} nested>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {ideas.images.map((img) => (
                <button
                  key={img.src}
                  type="button"
                  onClick={() => setLightbox(img)}
                  className="group overflow-hidden rounded-xl border border-line"
                >
                  <img
                    src={img.src}
                    alt={img.alt}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                  />
                </button>
              ))}
            </div>
          </Collapse>
        </div>
      </Collapse>

      <Lightbox src={lightbox?.src ?? null} alt={lightbox?.alt ?? ''} onClose={() => setLightbox(null)} />
    </>
  )
}
