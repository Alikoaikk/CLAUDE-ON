import { useLayoutEffect, useRef, lazy, Suspense } from 'react'
import { motion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import gsap from 'gsap'
import SplitType from 'split-type'
import { hero, navLinks } from '../data/content'
import { prefersReducedMotion, scrollToTarget } from '../hooks/useLenis'

const HeroOrb = lazy(() => import('./HeroOrb'))

export default function Hero() {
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
        scrollTrigger: {
          trigger: rootRef.current,
          start: 'top top',
          end: 'bottom 35%',
          scrub: true,
        },
      })
    }, rootRef)
    return () => ctx.revert()
  }, [])

  return (
    <div ref={rootRef} id="overview" className="relative flex min-h-screen items-center justify-center overflow-hidden">
      {/* ambient glows */}
      <div className="glow-blob animate-float-slow top-[-15%] left-[-10%] h-[55vmax] w-[55vmax] bg-coral/15" />
      <div className="glow-blob animate-float-slow right-[-15%] bottom-[-20%] h-[45vmax] w-[45vmax] bg-peach/10 [animation-delay:-9s]" />

      <Suspense fallback={null}>
        <HeroOrb />
      </Suspense>

      <div className="hero-content relative z-10 mx-auto max-w-5xl px-6 text-center">
        <motion.p
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.7, ease: 'easeOut' }}
          className="glass mb-8 inline-flex rounded-full px-5 py-2 font-mono text-xs tracking-widest text-muted"
        >
          {hero.lastUpdated}
        </motion.p>

        <h1
          ref={titleRef}
          className="font-display text-[clamp(4rem,14vw,11rem)] leading-[0.95] font-semibold tracking-tight opacity-0 [&_.char]:inline-block"
          style={{ perspective: 600 }}
        >
          <span className="text-ink">Claude</span>
          <span className="text-gradient" data-gradient>-ON</span>
          <span className="cursor-blink" aria-hidden />
        </h1>

        <motion.h2
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mt-10 font-display text-2xl font-medium text-ink italic md:text-4xl"
        >
          {hero.heading}
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.05, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted md:text-xl"
        >
          {hero.intro}
        </motion.p>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.25, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto mt-7 max-w-xl text-sm leading-relaxed text-faint"
        >
          A friendly field guide to the Claude family — scroll to explore top to bottom, or jump
          straight to a topic.
        </motion.p>

        {/* primary CTA + quick-jump chips */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.4, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mt-9 flex flex-col items-center gap-5"
        >
          <button
            type="button"
            onClick={() => scrollToTarget('#products')}
            className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-coral to-peach px-6 py-3 text-sm font-semibold text-bg shadow-[0_10px_30px_rgba(217,119,87,0.35)] transition-shadow hover:shadow-[0_14px_40px_rgba(217,119,87,0.5)]"
          >
            Start the guide
            <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
          </button>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {navLinks.slice(1).map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => scrollToTarget(`#${id}`)}
                className="rounded-full border border-line px-3.5 py-1.5 text-xs font-medium text-muted transition-colors hover:border-coral/40 hover:text-ink"
              >
                {label}
              </button>
            ))}
          </div>
        </motion.div>
      </div>

      {/* scroll cue */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.7, duration: 1 }}
        className="absolute bottom-10 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-3"
      >
        <span className="font-mono text-[10px] tracking-[0.4em] text-faint uppercase">scroll</span>
        <span className="animate-scroll-cue block h-12 w-px bg-gradient-to-b from-coral to-transparent" />
      </motion.div>
    </div>
  )
}
