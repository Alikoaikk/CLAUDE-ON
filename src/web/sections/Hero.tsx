import { useLayoutEffect, useRef, lazy, Suspense } from 'react'
import { motion } from 'motion/react'
import gsap from 'gsap'
import SplitType from 'split-type'
import type { SectionContent } from '@shared/content'
import { EASE, useMotionOn } from './_tokens'

const HeroOrb = lazy(() => import('../../components/HeroOrb'))

export default function Hero({ title, accent, heading, intro, showOrb, scrollCue }: SectionContent['hero']) {
  // One flag for every entrance: the band's reveal switch off, or the reader's
  // reduced-motion preference, both render the final state immediately. The
  // headline may start hidden ONLY when the intro that reveals it will run.
  // `useMotionOn` is reactive, so turning reduced-motion on mid-visit takes
  // effect without a reload — a bare matchMedia read would not.
  const revealOn = useMotionOn()
  const rootRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const drift = revealOn ? 'animate-float-slow' : ''

  useLayoutEffect(() => {
    if (!revealOn) return
    const ctx = gsap.context(() => {
      const split = new SplitType(titleRef.current!, { types: 'chars' })
      // background-clip:text doesn't survive SplitType's nested spans —
      // re-apply the gradient on each char inside the gradient segment
      split.chars?.forEach((c) => {
        if (c.closest('[data-gradient]')) c.classList.add('text-gradient')
      })
      gsap.set(titleRef.current, { opacity: 1 })
      gsap.from(split.chars, {
        yPercent: 115,
        opacity: 0,
        rotateX: -40,
        stagger: 0.045,
        duration: 1.1,
        ease: 'power4.out',
        delay: 0.25,
      })

      // scale/fade the hero content away as you scroll past it
      gsap.to('.hero-content', {
        opacity: 0,
        scale: 0.92,
        y: -80,
        ease: 'none',
        scrollTrigger: { trigger: rootRef.current, start: 'top top', end: 'bottom 35%', scrub: true },
      })
    }, rootRef)
    return () => ctx.revert()
    // re-run when the words change, so a CMS edit re-splits the headline
  }, [revealOn, title, accent])

  return (
    <div
      ref={rootRef}
      id="overview"
      className="relative flex min-h-screen items-center justify-center overflow-hidden"
    >
      {/* Ambient glows. The drift is a CSS animation, so the reveal switch has
          to gate the class itself — index.css's reduced-motion block knows
          nothing about the CMS property. */}
      <div
        className={`glow-blob top-[-15%] left-[-10%] h-[55vmax] w-[55vmax] bg-coral/15 ${drift}`}
      />
      <div
        className={`glow-blob right-[-15%] bottom-[-20%] h-[45vmax] w-[45vmax] bg-peach/10 [animation-delay:-9s] ${drift}`}
      />

      {showOrb && (
        <Suspense fallback={null}>
          <HeroOrb />
        </Suspense>
      )}

      <div className="hero-content relative z-10 mx-auto max-w-5xl px-6 text-center">
        <h1
          ref={titleRef}
          aria-label={`${title}${accent}`}
          className={`font-display text-[clamp(2.6rem,13vw,11rem)] leading-[0.95] font-semibold tracking-tight [&_.char]:inline-block ${revealOn ? 'opacity-0' : ''}`}
          style={{ perspective: 600 }}
        >
          <span className="text-ink">{title}</span>
          {/* SplitType trims each segment's text, so a space that opens the
              accent ("Claude" + " Code") vanishes and the two words fuse. The
              gap is drawn as an empty spacer it has nothing to split, and the
              heading's accessible name carries the real space. */}
          {/^\s/.test(accent) && <span aria-hidden className="inline-block w-[0.22em]" />}
          <span className="text-gradient" data-gradient>
            {accent.trimStart()}
          </span>
          <span className="cursor-blink" aria-hidden />
        </h1>

        {heading && (
          <motion.h2
            initial={revealOn ? { opacity: 0, y: 24 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9, duration: 0.8, ease: EASE }}
            className="mt-10 font-display text-2xl font-medium text-ink italic md:text-4xl"
          >
            {heading}
          </motion.h2>
        )}

        {intro && (
          <motion.p
            initial={revealOn ? { opacity: 0, y: 24 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.05, duration: 0.8, ease: EASE }}
            className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted md:text-xl"
          >
            {intro}
          </motion.p>
        )}
      </div>

      {scrollCue && (
        <motion.div
          initial={revealOn ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.7, duration: 1 }}
          className="absolute bottom-10 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-3"
        >
          <span className="font-mono text-[10px] tracking-[0.4em] text-faint uppercase">{scrollCue}</span>
          <span
            className={`block h-12 w-px bg-coral/40 ${revealOn ? 'animate-scroll-cue' : ''}`}
          />
        </motion.div>
      )}
    </div>
  )
}
