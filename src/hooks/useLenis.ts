import { useEffect } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

let lenisInstance: Lenis | null = null

export function getLenis() {
  return lenisInstance
}

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Boots Lenis smooth scrolling and keeps GSAP's ScrollTrigger in sync.
 *
 * `enabled` is a real switch, not a convenience: Lenis takes the wheel for the
 * WHOLE document, so on a screen built out of its own scrolling panes — the
 * editor's page rail, its sidebar — a wheel over a pane moves the page behind
 * it instead. It also runs a rAF loop per document, and the editor mounts one
 * document per live preview. Both are reasons the editor scrolls natively.
 */
export function useLenis(enabled = true) {
  useEffect(() => {
    if (!enabled) return
    if (prefersReducedMotion()) return

    const lenis = new Lenis({
      duration: 0.9,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    })
    lenisInstance = lenis

    lenis.on('scroll', ScrollTrigger.update)

    const tick = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)

    return () => {
      gsap.ticker.remove(tick)
      lenis.destroy()
      lenisInstance = null
    }
  }, [enabled])
}

export function scrollToTarget(target: string | number) {
  const lenis = getLenis()
  if (lenis) {
    lenis.scrollTo(target, { offset: -90, duration: 1.4 })
  } else if (typeof target === 'string') {
    document.querySelector(target)?.scrollIntoView({ behavior: 'smooth' })
  } else {
    window.scrollTo({ top: target, behavior: 'smooth' })
  }
}
