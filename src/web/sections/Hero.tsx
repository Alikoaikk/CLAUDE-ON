import { useLayoutEffect, useRef, lazy, Suspense } from 'react'
import { motion } from 'motion/react'
import gsap from 'gsap'
import SplitType from 'split-type'
import type { SectionContent } from '@shared/content'
import { prefersReducedMotion } from '../../hooks/useLenis'

const HeroOrb = lazy(() => import('../../components/HeroOrb'))

export default function Hero({ title, accent, heading, intro, showOrb, scrollCue }: SectionContent['hero']) {
  const rootRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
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
  }, [title, accent])

  return (
    <div
      ref={rootRef}
      id="overview"
      className="relative flex min-h-screen items-center justify-center overflow-hidden"
    >
      {/* ambient glows */}
      <div className="glow-blob animate-float-slow top-[-15%] left-[-10%] h-[55vmax] w-[55vmax] bg-coral/15" />
      <div className="glow-blob animate-float-slow right-[-15%] bottom-[-20%] h-[45vmax] w-[45vmax] bg-peach/10 [animation-delay:-9s]" />

      {showOrb && (
        <Suspense fallback={null}>
          <HeroOrb />
        </Suspense>
      )}

      <div className="hero-content relative z-10 mx-auto max-w-5xl px-6 text-center">
        <h1
          ref={titleRef}
          className="font-display text-[clamp(4rem,14vw,11rem)] leading-[0.95] font-semibold tracking-tight opacity-0 [&_.char]:inline-block"
          style={{ perspective: 600 }}
        >
          <span className="text-ink">{title}</span>
          <span className="text-gradient" data-gradient>
            {accent}
          </span>
          <span className="cursor-blink" aria-hidden />
        </h1>

        {heading && (
          <motion.h2
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="mt-10 font-display text-2xl font-medium text-ink italic md:text-4xl"
          >
            {heading}
          </motion.h2>
        )}

        {intro && (
          <motion.p
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.05, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted md:text-xl"
          >
            {intro}
          </motion.p>
        )}
      </div>

      {scrollCue && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.7, duration: 1 }}
          className="absolute bottom-10 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-3"
        >
          <span className="font-mono text-[10px] tracking-[0.4em] text-faint uppercase">{scrollCue}</span>
          <span className="animate-scroll-cue block h-12 w-px bg-coral/40" />
        </motion.div>
      )}
    </div>
  )
}
