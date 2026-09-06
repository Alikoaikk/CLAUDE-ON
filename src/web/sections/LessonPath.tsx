/**
 * The course spine: every lesson on one line, in the order it is meant to be
 * read.
 *
 * The move is the line itself, and it is an argument rather than a decoration.
 * A grid of lesson cards says "pick one"; a single rule running the height of
 * the band with a node on it at every lesson says "these are one path". The
 * coral fill is drawn over that rule in step with how far down the band you
 * have scrolled, so the path fills in as you walk it, and the cards keep
 * alternating sides *across* group boundaries instead of restarting — one
 * path, grouped, not four lists.
 *
 * Completion is read live from the reader's own record, keyed by each lesson's
 * progress name. Signed out there is no record at all, so every lesson reads
 * "Not started" and the meter sits at zero: the band never errors and never
 * disappears for want of a session.
 *
 * Only lessons that carry a progress name are counted. A lesson nobody can
 * tick off would otherwise sit in the denominator forever and hold the meter
 * below 100% no matter how much of the course you finished.
 */

import { useRef } from 'react'
import { motion, useScroll } from 'motion/react'
import { ArrowRight, Check, Circle } from 'lucide-react'
import type { SectionContent } from '@shared/content'
import { useProgress } from '../../context/ProgressContext'
import { BAND, EASE, TYPE, VIEWPORT, useMotionOn } from './_tokens'
import { BandHeader, Rise, SmartLink } from './_kit'

type Lesson = SectionContent['lesson_path']['phases'][number]['lessons'][number]

/** How much of a lesson each stored state is worth, for the meter. */
const SCORE: Record<string, number> = { Done: 100, 'In progress': 50 }

const PILL: Record<string, string> = {
  Done: 'border-coral/30 bg-coral/15 text-coral',
  'In progress': 'border-peach/30 bg-peach/15 text-code',
  'Not started': 'border-line bg-elevated text-faint',
}

function LessonCard({
  lesson,
  number,
  state,
  side,
}: {
  lesson: Lesson
  number: number
  /** empty when this lesson is not something anyone can tick off */
  state: string
  side: 'left' | 'right'
}) {
  const done = state === 'Done'

  const inner = (
    <>
      <span
        aria-hidden="true"
        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-display text-2xl font-semibold tabular-nums ring-1 transition-colors ${
          done
            ? 'bg-coral/15 text-coral ring-coral/45'
            : 'bg-elevated text-ink ring-line group-hover:text-coral group-hover:ring-coral/40'
        }`}
      >
        {String(number).padStart(2, '0')}
      </span>

      <span className="min-w-0 flex-1">
        <span className={`block ${TYPE.item}`}>{lesson.title}</span>
        {lesson.blurb && (
          <span className="mt-1 block text-sm leading-relaxed text-muted">{lesson.blurb}</span>
        )}
      </span>

      <span className="flex shrink-0 items-center gap-3">
        {state && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${PILL[state] ?? PILL['Not started']}`}
          >
            {done ? (
              <Check size={12} strokeWidth={3} aria-hidden="true" />
            ) : (
              <Circle size={9} strokeWidth={0} fill="currentColor" aria-hidden="true" />
            )}
            {state}
          </span>
        )}
        {lesson.href && (
          <ArrowRight
            size={18}
            aria-hidden="true"
            className="text-faint transition-all group-hover:translate-x-0.5 group-hover:text-coral"
          />
        )}
      </span>
    </>
  )

  const shell = 'card group flex w-full flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:gap-5 md:w-[46%]'

  return (
    <li className={`relative md:flex md:w-full ${side === 'left' ? 'md:justify-start' : 'md:justify-end'}`}>
      {/* the node this card hangs off, drawn on the spine itself */}
      <span
        aria-hidden="true"
        className={`absolute top-8 left-1/2 z-10 hidden h-3 w-3 -translate-x-1/2 rounded-full ring-4 ring-bg transition-colors md:block ${
          done ? 'bg-coral' : 'bg-line'
        }`}
      />
      {/* A lesson with no destination is still worth listing — it is on the
          path, it just cannot be opened yet. Drawing it as a link would be a
          promise the content has not made. */}
      {lesson.href ? (
        <SmartLink href={lesson.href} className={`${shell} card-hover`}>
          {inner}
        </SmartLink>
      ) : (
        <div className={shell}>{inner}</div>
      )}
    </li>
  )
}

export default function LessonPath({
  eyebrow,
  heading,
  lead,
  phases,
}: SectionContent['lesson_path']) {
  const { states } = useProgress()
  const on = useMotionOn()

  // The fill tracks the whole band, not each group, so the line reads as one
  // continuous walk even though the lessons are grouped.
  const spine = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: spine,
    offset: ['start center', 'end center'],
  })

  const lessons = phases.flatMap((phase) => phase.lessons)
  const tracked = lessons.filter((lesson) => lesson.progressId)
  const done = tracked.filter((lesson) => states[lesson.progressId] === 'Done').length
  const percent = tracked.length
    ? Math.round(
        tracked.reduce((sum, lesson) => sum + (SCORE[states[lesson.progressId] ?? ''] ?? 0), 0) /
          tracked.length,
      )
    : 0

  // Where each group starts in the overall sequence, so the numbering and the
  // left/right alternation carry across group boundaries rather than restarting
  // inside each one. Computed up front rather than counted during the render:
  // a value that changes as the tree is drawn reads differently depending on
  // when React gets to it.
  const startOf = phases.reduce<number[]>(
    (acc, phase) => [...acc, acc[acc.length - 1] + phase.lessons.length],
    [0],
  )

  return (
    <div className={BAND.body}>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <BandHeader eyebrow={eyebrow} heading={heading} lead={lead} />

        {tracked.length > 0 && (
          <Rise className="w-full shrink-0 sm:w-56">
            <div className="mb-2 flex items-center justify-between font-mono text-[11px] text-faint tabular-nums">
              <span>
                {done} of {tracked.length} done
              </span>
              <span className="text-coral">{percent}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-tint-2">
              {/* the width carries the reading; the animation only uncovers it,
                  so with motion off the bar still shows the real figure */}
              <motion.div
                style={{ width: `${percent}%` }}
                initial={on ? { scaleX: 0 } : false}
                whileInView={{ scaleX: 1 }}
                viewport={VIEWPORT}
                transition={{ duration: 1, ease: EASE }}
                className="h-full origin-left rounded-full bg-coral"
              />
            </div>
          </Rise>
        )}
      </div>

      <div ref={spine} className="relative mt-14 space-y-14">
        <div
          aria-hidden="true"
          className="absolute top-0 bottom-0 left-1/2 hidden w-px -translate-x-1/2 bg-line md:block"
        />
        {/* scroll-linked, so it is the one part that simply is not drawn when
            the reader (or the page) has asked for no movement */}
        {on && (
          <motion.div
            aria-hidden="true"
            style={{ scaleY: scrollYProgress }}
            className="absolute top-0 bottom-0 left-1/2 hidden w-px origin-top -translate-x-1/2 bg-gradient-to-b from-coral via-coral/70 to-coral/20 md:block"
          />
        )}

        {phases.map((phase, pi) => {
          const start = startOf[pi]

          return (
            <Rise key={`${phase.label}-${pi}`} index={pi === 0 ? 0 : 1}>
              {/* the band's own background behind the label, so the spine does
                  not run through the words */}
              <div className="relative mb-5 flex items-baseline gap-4 md:bg-bg">
                {phase.label && <h4 className={TYPE.item}>{phase.label}</h4>}
                <span aria-hidden="true" className="h-px flex-1 bg-line" />
                <span className={TYPE.figure}>
                  {phase.lessons.length} {phase.lessons.length === 1 ? 'lesson' : 'lessons'}
                </span>
              </div>
              {phase.hint && (
                <p className="mb-6 max-w-prose text-sm leading-relaxed text-muted">{phase.hint}</p>
              )}

              <ol className="space-y-6 md:space-y-10">
                {phase.lessons.map((lesson, li) => (
                  <LessonCard
                    key={`${lesson.title}-${li}`}
                    lesson={lesson}
                    number={start + li + 1}
                    state={lesson.progressId ? (states[lesson.progressId] ?? 'Not started') : ''}
                    side={(start + li) % 2 === 0 ? 'left' : 'right'}
                  />
                ))}
              </ol>
            </Rise>
          )
        })}
      </div>
    </div>
  )
}
