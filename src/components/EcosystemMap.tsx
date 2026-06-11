import { useLayoutEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ecosystem } from '../data/content'
import { prefersReducedMotion } from '../hooks/useLenis'
import Reveal from './ui/Reveal'

gsap.registerPlugin(ScrollTrigger)

interface NodeProps {
  x: number
  y: number
  w?: number
  h?: number
  label: string
  sub?: string
  accent?: boolean
}

function Node({ x, y, w = 190, h = 58, label, sub, accent = false }: NodeProps) {
  return (
    <g
      className="eco-node cursor-default transition-transform duration-300 hover:scale-[1.06]"
      style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
    >
      <rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={15}
        fill={accent ? 'rgba(217,119,87,0.12)' : 'rgba(255,255,255,0.04)'}
        stroke={accent ? 'rgba(217,119,87,0.55)' : 'rgba(255,255,255,0.12)'}
        strokeWidth={1.4}
      />
      <text
        x={x}
        y={sub ? y - 4 : y + 5}
        textAnchor="middle"
        fill={accent ? '#e8a87c' : '#edeae4'}
        fontSize={17}
        fontWeight={600}
        fontFamily="Inter, sans-serif"
      >
        {label}
      </text>
      {sub && (
        <text
          x={x}
          y={y + 17}
          textAnchor="middle"
          fill="#9b958a"
          fontSize={12.5}
          fontFamily="JetBrains Mono, monospace"
        >
          {sub}
        </text>
      )}
    </g>
  )
}

export default function EcosystemMap() {
  const [view, setView] = useState<'map' | 'ascii'>('map')
  const rootRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (view !== 'map' || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      const paths = gsap.utils.toArray<SVGPathElement>('.draw-path')
      paths.forEach((p) => {
        const len = p.getTotalLength()
        gsap.set(p, { strokeDasharray: len, strokeDashoffset: len })
      })

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: rootRef.current,
          start: 'top 78%',
          end: 'center 45%',
          scrub: 0.7,
        },
      })
      tl.from('.eco-node', {
        scale: 0,
        opacity: 0,
        transformOrigin: 'center',
        stagger: 0.07,
        ease: 'back.out(1.6)',
      })
        .to(paths, { strokeDashoffset: 0, stagger: 0.09, ease: 'none' }, '<0.15')
        .from('.eco-label', { opacity: 0, y: 10 }, '>-0.2')
        .from('.flow-dot', { opacity: 0 }, '<')
    }, rootRef)
    return () => ctx.revert()
  }, [view])

  return (
    <div ref={rootRef}>
      <Reveal className="mt-4">
        <blockquote className="border-l-2 border-coral pl-5 text-lg text-muted italic">
          {ecosystem.quote}
        </blockquote>
      </Reveal>

      <Reveal delay={0.1}>
        <div className="mt-10 flex justify-end">
          <div className="glass inline-flex rounded-full p-1 font-mono text-xs">
            {(['map', 'ascii'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`relative rounded-full px-4 py-2 tracking-widest uppercase transition-colors ${
                  view === v ? 'text-bg' : 'text-muted hover:text-ink'
                }`}
              >
                {view === v && (
                  <motion.span
                    layoutId="eco-toggle"
                    transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-coral to-peach"
                  />
                )}
                <span className="relative">{v}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="glass relative mt-4 overflow-hidden rounded-3xl">
          <div className="glow-blob animate-float-slow top-[-30%] left-[20%] h-[40vmax] w-[40vmax] bg-coral/8" />
          <AnimatePresence mode="wait">
            {view === 'map' ? (
              <motion.div
                key="map"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
                className="overflow-x-auto"
              >
                <svg
                  viewBox="0 0 1000 700"
                  className="mx-auto block h-auto w-full min-w-[720px] max-w-5xl p-4 md:p-8"
                  role="img"
                  aria-label="Diagram of how Claude products connect: Claude API powers Claude.ai, Claude Code and Claude Mythos; Claude.ai leads to Claude Design which hands off to Claude Code to build the code; Claude.ai also powers Claude in Chrome, Excel, PowerPoint and Cowork."
                >
                  <defs>
                    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                      <path d="M 0 1 L 9 5 L 0 9 z" fill="#d97757" />
                    </marker>
                  </defs>

                  {/* connectors */}
                  <g stroke="rgba(217,119,87,0.5)" strokeWidth="1.6" fill="none">
                    <path className="draw-path" d="M 500 99 V 160 H 250 V 205" markerEnd="url(#arrow)" />
                    <path className="draw-path" d="M 500 99 V 205" markerEnd="url(#arrow)" />
                    <path className="draw-path" d="M 500 99 V 160 H 750 V 205" markerEnd="url(#arrow)" />
                    <path className="draw-path" d="M 250 269 V 385" markerEnd="url(#arrow)" />
                    <path className="draw-path" d="M 500 269 V 385" markerEnd="url(#arrow)" />
                    <path className="draw-path" d="M 348 420 H 395" markerEnd="url(#arrow)" strokeWidth="2.2" />
                  </g>

                  {/* Claude.ai → "also powers" row, dashed */}
                  <g stroke="rgba(232,168,124,0.28)" strokeWidth="1.3" fill="none" strokeDasharray="5 6">
                    <path className="draw-path" d="M 215 269 C 130 360, 120 480, 180 590" />
                    <path className="draw-path" d="M 240 269 C 230 400, 300 500, 395 590" />
                    <path className="draw-path" d="M 265 269 C 330 420, 480 510, 612 590" />
                    <path className="draw-path" d="M 285 269 C 420 440, 650 540, 818 590" />
                  </g>

                  {/* travelling flow dots */}
                  <circle className="flow-dot" r="3.5" fill="#e8a87c">
                    <animateMotion dur="3.2s" repeatCount="indefinite" path="M 500 99 V 205" />
                  </circle>
                  <circle className="flow-dot" r="3.5" fill="#e8a87c">
                    <animateMotion dur="2.4s" repeatCount="indefinite" path="M 348 420 H 395" />
                  </circle>
                  <circle className="flow-dot" r="3" fill="#e8a87c" opacity="0.7">
                    <animateMotion dur="4s" repeatCount="indefinite" path="M 500 99 V 160 H 250 V 205" />
                  </circle>
                  <circle className="flow-dot" r="3" fill="#e8a87c" opacity="0.7">
                    <animateMotion dur="4s" begin="1s" repeatCount="indefinite" path="M 500 99 V 160 H 750 V 205" />
                  </circle>

                  {/* nodes */}
                  <Node x={500} y={70} label="Claude API" accent />
                  <Node x={250} y={237} label="Claude.ai" />
                  <Node x={500} y={237} label="Claude Code" />
                  <Node x={750} y={237} label="Claude Mythos" />
                  <Node x={250} y={420} label="Claude Design" />
                  <Node x={500} y={420} h={66} label="Claude Code" sub="(Build the code)" />

                  <text
                    className="eco-label"
                    x={70}
                    y={552}
                    fill="#9b958a"
                    fontSize={14}
                    fontFamily="JetBrains Mono, monospace"
                    letterSpacing="2"
                  >
                    Claude.ai also powers:
                  </text>

                  <Node x={180} y={622} w={200} label="Claude in Chrome" />
                  <Node x={398} y={622} w={190} label="Claude in Excel" />
                  <Node x={615} y={622} w={200} label="Claude in PowerPt" />
                  <Node x={820} y={622} w={140} label="Cowork" />
                </svg>
              </motion.div>
            ) : (
              <motion.div
                key="ascii"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
                className="overflow-x-auto p-6 md:p-10"
              >
                <pre className="font-mono text-[11px] leading-relaxed text-peach/90 md:text-[13px]">
                  {ecosystem.ascii}
                </pre>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Reveal>
    </div>
  )
}
