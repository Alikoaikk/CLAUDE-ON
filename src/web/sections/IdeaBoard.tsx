import { useState } from 'react'
import { motion } from 'motion/react'
import { Lightbulb, Image as ImageIcon, Sparkles, CircleHelp, Wrench } from 'lucide-react'
import type { SectionContent } from '@shared/content'
import { useRevealOn } from '@shared/reveal'
import Collapse from '../../components/ui/Collapse'
import TagChip from '../../components/ui/TagChip'
import Lightbox from '../../components/ui/Lightbox'

function ListBlock({
  label,
  items,
  icon,
  ordered,
}: {
  label: string
  items: string[]
  icon: React.ReactNode
  ordered?: boolean
}) {
  const revealOn = useRevealOn()
  if (items.length === 0) return null
  const List = ordered ? 'ol' : 'ul'

  return (
    <div>
      <h4 className="mb-4 flex items-center gap-2 font-display text-xl font-medium text-ink">
        {icon} {label}
      </h4>
      <List className="space-y-2.5">
        {items.map((item, i) => (
          <motion.li
            key={`${item}-${i}`}
            initial={revealOn ? { opacity: 0, x: -14 } : false}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.07, duration: 0.45 }}
            className="flex items-start gap-3 text-muted"
          >
            {ordered ? (
              <span className="mt-0.5 font-mono text-xs text-coral tabular-nums">
                {String(i + 1).padStart(2, '0')}
              </span>
            ) : (
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral/70" />
            )}
            {item}
          </motion.li>
        ))}
      </List>
    </div>
  )
}

export default function IdeaBoard({
  heading,
  tagsLabel,
  tags,
  skillsLabel,
  skills,
  questionsLabel,
  questions,
  images,
}: SectionContent['idea_board']) {
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null)

  return (
    <div className="mx-auto w-full max-w-7xl px-6 py-3">
      <Collapse title={heading} icon={<Lightbulb size={18} className="text-muted" />}>
        <div className="space-y-10">
          {tags.length > 0 && (
            <div>
              <h4 className="mb-4 flex items-center gap-2 font-display text-xl font-medium text-ink">
                <Sparkles size={16} className="text-coral" /> {tagsLabel}
              </h4>
              <div className="flex flex-wrap gap-3">
                {tags.map((tag, i) => (
                  <TagChip key={`${tag}-${i}`} label={tag} index={i} />
                ))}
              </div>
            </div>
          )}

          <ListBlock
            label={skillsLabel}
            items={skills}
            icon={<Wrench size={16} className="text-coral" />}
          />
          <ListBlock
            label={questionsLabel}
            items={questions}
            icon={<CircleHelp size={16} className="text-coral" />}
            ordered
          />

          {images.length > 0 && (
            <div>
              <h4 className="mb-4 flex items-center gap-2 font-display text-xl font-medium text-ink">
                <ImageIcon size={16} className="text-coral" /> Screenshots
              </h4>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {images.map((img, i) => (
                  <button
                    key={`${img.src}-${i}`}
                    type="button"
                    onClick={() => setLightbox({ src: img.src, alt: img.alt })}
                    className="group overflow-hidden rounded-2xl border border-line transition-colors hover:border-coral/40"
                  >
                    <img
                      src={img.src}
                      alt={img.alt}
                      loading="lazy"
                      className="w-full transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </Collapse>

      {lightbox && (
        <Lightbox src={lightbox.src} alt={lightbox.alt} onClose={() => setLightbox(null)} />
      )}
    </div>
  )
}
