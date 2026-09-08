/**
 * The shared pieces every section band is built from.
 *
 * Before this existed each component re-typed its own container, heading and
 * motion transition, and they drifted: five different vertical rhythms, `<h3>`
 * at two sizes for the same semantic level, and the ease array copied out by
 * hand a dozen times. Declaring them once is what makes twenty-eight bands read
 * as one site.
 *
 * The constants and the motion hook live in `./_tokens` — Fast Refresh only
 * works when a module exports components alone.
 */

import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import type { LinkRef } from '@shared/content'
import { EASE, TYPE, VIEWPORT, useMotionOn } from './_tokens'
import InlineMd from '../../components/ui/InlineMd'

/**
 * The staggered entrance, which was the single most-copied block in the tree.
 * `index` drives the delay; passing none makes it a plain one-shot reveal.
 *
 * When motion is off this renders the finished state with no flash —
 * `initial={false}` makes Motion adopt the target as its start.
 */
export function Rise({
  children,
  index = 0,
  y = 20,
  step = 0.07,
  duration = 0.6,
  className,
}: {
  children: ReactNode
  index?: number
  y?: number
  step?: number
  duration?: number
  className?: string
}) {
  const on = useMotionOn()
  return (
    <motion.div
      initial={on ? { opacity: 0, y } : false}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration, delay: index * step, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/**
 * A band's opening: eyebrow, heading, lead. Every piece is optional, and the
 * whole header disappears when an editor has cleared all three — an empty
 * heading must not leave a gap where a heading used to be.
 */
export function BandHeader({
  eyebrow,
  heading,
  lead,
  align = 'left',
  size = 'band',
}: {
  eyebrow?: string
  heading?: string
  lead?: string
  align?: 'left' | 'center'
  size?: 'band' | 'panel'
}) {
  if (!eyebrow && !heading && !lead) return null
  const centered = align === 'center'
  return (
    <Rise className={centered ? 'text-center' : undefined}>
      {eyebrow && <p className={TYPE.eyebrowCoral}>{eyebrow}</p>}
      {heading && <h3 className={`${TYPE[size]} ${eyebrow ? 'mt-3' : ''}`}>{heading}</h3>}
      {lead && (
        <p className={`${TYPE.lead} ${centered ? 'mx-auto' : ''}`}>
          <InlineMd text={lead} />
        </p>
      )}
    </Rise>
  )
}

/**
 * A link that knows whether it leaves the site. Internal targets route through
 * `react-router` so the SPA never does a full page load; external ones open in
 * a new tab.
 */
export function SmartLink({
  href,
  className,
  children,
}: {
  href: string
  className?: string
  children: ReactNode
}) {
  if (/^https?:/.test(href)) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={className}>
        {children}
      </a>
    )
  }
  return (
    <Link to={href} className={className}>
      {children}
    </Link>
  )
}

/** The site's pill button, lifted verbatim out of `Callout` so it stays one shape. */
export function PillLink({ cta, tone = 'quiet' }: { cta: LinkRef; tone?: 'quiet' | 'loud' }) {
  const cls =
    tone === 'loud'
      ? 'group inline-flex shrink-0 items-center gap-2 rounded-full bg-coral px-5 py-2.5 text-sm font-semibold text-on-coral transition-colors hover:bg-coral-bright'
      : 'group inline-flex shrink-0 items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-coral/40'
  return (
    <SmartLink href={cta.href} className={cls}>
      {cta.label}
      <ArrowUpRight size={16} className="transition-transform group-hover:translate-x-0.5" />
    </SmartLink>
  )
}
