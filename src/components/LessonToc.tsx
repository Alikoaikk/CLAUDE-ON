/**
 * The "On this page" rail — a lesson's chapters, in the right margin.
 *
 * A lesson opts in with the page property `showToc`, and the rail is built
 * from the only headings that are real destinations: the `section_intro`
 * bands that carry an `anchorId`. Fewer than two chapters is not a table of
 * contents, so the caller renders nothing.
 *
 * **It never narrows the bands.** The section stack is `max-w-7xl` (80rem) and
 * centred; the rail is positioned in the empty margin beside it, and only when
 * that margin is genuinely wide enough — 80rem plus a rail plus a gutter on
 * each side. Between those widths a compact variant shows the chapter numbers
 * alone; narrower than that there is no honest place for it and it is hidden.
 * The measurement is done in JS rather than a media query because the two
 * variants need different widths, and a rail that overflowed would give the
 * whole document a horizontal scrollbar.
 *
 * Active chapter tracking is the nav's pattern (design.md §16): an
 * IntersectionObserver over the anchors, and a click *commits* its
 * destination — measurement is held while the smooth scroll travels, because
 * otherwise the rail would report every chapter it crosses on the way. Taking
 * the wheel back cancels the hold.
 */

import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Rise } from '@web/sections/_kit'
import { TYPE, useMotionOn } from '@web/sections/_tokens'
import { scrollToTarget } from '../hooks/useLenis'

export interface TocItem {
  /** the anchor this chapter lives at, without the `#` */
  id: string
  title: string
  /** the ordinal shown in mono, when the chapter has one */
  chapter?: string
}

/** How long a committed click holds off measurement — the smooth scroll's own duration. */
const HOLD_MS = 1600

/** Hold measurement until the page arrives. Module scope on purpose, as in the
 *  nav: reading the clock is a click's side effect, never something render may do. */
function holdMeasurement(until: { current: number }) {
  until.current = performance.now() + HOLD_MS
}

/** The width of each variant, and the narrowest viewport it fits beside the bands in. */
const FULL = { width: 160, min: 1640 }
const COMPACT = { width: 44, min: 1400 }

export default function LessonToc({ items }: { items: TocItem[] }) {
  const [active, setActive] = useState('')
  const [fit, setFit] = useState<'none' | 'compact' | 'full'>('none')
  const committedUntil = useRef(0)
  const motionOn = useMotionOn()

  // a stable key: `items` is rebuilt on every render (the page is re-read from
  // the bundle each time), so depending on the array itself would tear the
  // observer down and rebuild it continuously
  const ids = items.map((i) => i.id).join(' ')

  useEffect(() => {
    const full = window.matchMedia(`(min-width: ${FULL.min}px)`)
    const compact = window.matchMedia(`(min-width: ${COMPACT.min}px)`)
    const measure = () => setFit(full.matches ? 'full' : compact.matches ? 'compact' : 'none')
    measure()
    full.addEventListener('change', measure)
    compact.addEventListener('change', measure)
    return () => {
      full.removeEventListener('change', measure)
      compact.removeEventListener('change', measure)
    }
  }, [])

  useEffect(() => {
    const cancelHold = () => {
      committedUntil.current = 0
    }
    window.addEventListener('wheel', cancelHold, { passive: true })
    window.addEventListener('touchstart', cancelHold, { passive: true })

    const observer = new IntersectionObserver(
      (entries) => {
        if (performance.now() < committedUntil.current) return
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id)
        }
      },
      { rootMargin: '-35% 0px -55% 0px' },
    )
    for (const id of ids.split(' ')) {
      const el = id ? document.getElementById(id) : null
      if (el) observer.observe(el)
    }

    return () => {
      window.removeEventListener('wheel', cancelHold)
      window.removeEventListener('touchstart', cancelHold)
      observer.disconnect()
    }
  }, [ids])

  if (fit === 'none') return null

  /** Commit the destination, hold measurement, and let Lenis (or the browser) travel. */
  const go = (id: string) => {
    setActive(id)
    holdMeasurement(committedUntil)
    scrollToTarget(`#${id}`)
  }

  const compact = fit === 'compact'
  const { width } = compact ? COMPACT : FULL

  return (
    <aside
      aria-label="On this page"
      // The empty margin to the right of the 80rem band column. `absolute`
      // inside the main wrapper (not `fixed`) so the rail belongs to the
      // article and stops at the footer instead of floating over it.
      className="absolute inset-y-0"
      style={{ left: 'calc(50% + 40rem + 0.75rem)', width }}
    >
      <Rise className="h-full">
        <nav className="sticky top-32 max-h-[70vh] overflow-y-auto pb-8">
          {compact ? (
            <ul className="flex flex-col items-center gap-1.5">
              {items.map((item) => {
                const on = active === item.id
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => go(item.id)}
                      title={item.title}
                      aria-label={item.title}
                      aria-current={on ? 'true' : undefined}
                      className={`flex h-9 w-9 items-center justify-center rounded-full font-mono text-[10px] tracking-wider tabular-nums transition-colors ${
                        on
                          ? 'bg-coral/15 text-coral ring-1 ring-coral/40'
                          : 'text-faint hover:bg-tint-1 hover:text-ink'
                      }`}
                    >
                      {item.chapter || '•'}
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <>
              <p className={TYPE.eyebrow}>On this page</p>
              {/* the hairline is the chapter sequence itself — the active
                  marker is the same rule, drawn in coral */}
              <ul className="mt-4 border-l border-line">
                {items.map((item) => {
                  const on = active === item.id
                  return (
                    <li key={item.id} className="relative -ml-px">
                      {on && motionOn && (
                        <motion.span
                          layoutId="lesson-toc-marker"
                          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                          className="absolute inset-y-0 left-0 w-px bg-coral"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => go(item.id)}
                        aria-current={on ? 'true' : undefined}
                        className={`flex w-full items-baseline gap-2 border-l py-2 pl-3 text-left text-[13px] leading-snug transition-colors ${
                          on
                            ? `text-ink ${motionOn ? 'border-transparent' : 'border-coral'}`
                            : 'border-transparent text-muted hover:text-ink'
                        }`}
                      >
                        {item.chapter && (
                          <span
                            className={`shrink-0 font-mono text-[10px] tabular-nums ${
                              on ? 'text-coral' : 'text-faint'
                            }`}
                          >
                            {item.chapter}
                          </span>
                        )}
                        <span className="min-w-0">{item.title}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </nav>
      </Rise>
    </aside>
  )
}
