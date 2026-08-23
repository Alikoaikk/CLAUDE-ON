import { useLayoutEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { prefersReducedMotion } from '../hooks/useLenis'
import Reveal from './ui/Reveal'

gsap.registerPlugin(ScrollTrigger)

interface NodeDef {
  id: string
  x: number
  y: number
  w?: number
  h?: number
  label: string
  sub?: string
  accent?: boolean
  level: 1 | 2 | 3 | 4
}

const NODES: NodeDef[] = [
  { id: 'api', x: 500, y: 70, label: 'Claude API', accent: true, level: 1 },
  { id: 'ai', x: 250, y: 237, label: 'Claude.ai', level: 2 },
  { id: 'code', x: 500, y: 237, label: 'Claude Code', level: 2 },
  { id: 'mythos', x: 750, y: 237, label: 'Claude Mythos', level: 2 },
  { id: 'design', x: 250, y: 420, label: 'Claude Design', level: 3 },
  { id: 'build', x: 500, y: 420, h: 66, label: 'Claude Code', sub: '(Build the code)', level: 3 },
  { id: 'chrome', x: 180, y: 622, w: 200, label: 'Claude in Chrome', level: 4 },
  { id: 'excel', x: 398, y: 622, w: 190, label: 'Claude in Excel', level: 4 },
  { id: 'ppt', x: 615, y: 622, w: 200, label: 'Claude in PowerPt', level: 4 },
  { id: 'cowork', x: 820, y: 622, w: 140, label: 'Cowork', level: 4 },
]

interface EdgeDef {
  from: string
  to: string
  d: string
  cls: 'e-l1' | 'e-l2' | 'e-handoff' | 'e-dashed'
  arrow?: boolean
  wide?: boolean
}

const EDGES: EdgeDef[] = [
  { from: 'api', to: 'ai', d: 'M 500 99 V 160 H 250 V 205', cls: 'e-l1', arrow: true },
  { from: 'api', to: 'code', d: 'M 500 99 V 205', cls: 'e-l1', arrow: true },
  { from: 'api', to: 'mythos', d: 'M 500 99 V 160 H 750 V 205', cls: 'e-l1', arrow: true },
  { from: 'ai', to: 'design', d: 'M 250 269 V 385', cls: 'e-l2', arrow: true },
  { from: 'code', to: 'build', d: 'M 500 269 V 385', cls: 'e-l2', arrow: true },
  { from: 'design', to: 'build', d: 'M 348 420 H 395', cls: 'e-handoff', arrow: true, wide: true },
  { from: 'ai', to: 'chrome', d: 'M 215 269 C 130 360, 120 480, 180 590', cls: 'e-dashed' },
  { from: 'ai', to: 'excel', d: 'M 240 269 C 230 400, 300 500, 395 590', cls: 'e-dashed' },
  { from: 'ai', to: 'ppt', d: 'M 265 269 C 330 420, 480 510, 612 590', cls: 'e-dashed' },
  { from: 'ai', to: 'cowork', d: 'M 285 269 C 420 440, 650 540, 818 590', cls: 'e-dashed' },
]

// dots drifting slowly along the main flows; begin offsets de-synchronize them
const FLOWS = [
  { d: 'M 500 99 V 205', dur: '4.2s', begin: '0s', r: 3.5 },
  { d: 'M 500 99 V 160 H 250 V 205', dur: '5.8s', begin: '0.6s', r: 3 },
  { d: 'M 500 99 V 160 H 750 V 205', dur: '5.8s', begin: '1.4s', r: 3 },
  { d: 'M 250 269 V 385', dur: '4.6s', begin: '0.9s', r: 3 },
  { d: 'M 500 269 V 385', dur: '4.6s', begin: '2s', r: 3 },
  { d: 'M 348 420 H 395', dur: '2.6s', begin: '0.3s', r: 3.5 },
]

function nodeOpacity(id: string, hovered: string | null) {
  if (!hovered) return 1
  if (id === hovered) return 1
  const connected = EDGES.some(
    (e) => (e.from === hovered && e.to === id) || (e.to === hovered && e.from === id),
  )
  return connected ? 1 : 0.18
}

function edgeOpacity(e: EdgeDef, hovered: string | null) {
  if (!hovered) return 1
  return e.from === hovered || e.to === hovered ? 1 : 0.12
}

function Node({ node, hovered, onHover }: { node: NodeDef; hovered: string | null; onHover: (id: string | null) => void }) {
  const { x, y, w = 190, h = 58, label, sub, accent } = node
  const lit = hovered === node.id
  return (
    <g
      className={`eco-node n-l${node.level}`}
      style={{
        transformBox: 'fill-box',
        transformOrigin: 'center',
        opacity: nodeOpacity(node.id, hovered),
        transition: 'opacity 0.3s ease',
      }}
      onMouseEnter={() => onHover(node.id)}
      onMouseLeave={() => onHover(null)}
    >
      <rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={16}
        fill={accent || lit ? 'color-mix(in srgb, var(--color-coral) 13%, transparent)' : 'var(--node-fill)'}
        stroke={accent || lit ? 'color-mix(in srgb, var(--color-coral) 60%, transparent)' : 'var(--node-stroke)'}
        strokeWidth={1.4}
        style={{ transition: 'fill 0.3s ease, stroke 0.3s ease' }}
      />
      <text
        x={x}
        y={sub ? y - 4 : y + 5}
        textAnchor="middle"
        fill={accent ? 'var(--color-coral)' : 'var(--color-ink)'}
        fontSize={17}
        fontWeight={600}
        fontFamily="Inter, sans-serif"
      >
        {label}
      </text>
      {sub && (
        <text x={x} y={y + 17} textAnchor="middle" fill="var(--color-muted)" fontSize={12.5} fontFamily="JetBrains Mono, monospace">
          {sub}
        </text>
      )}
    </g>
  )
}

/**
 * The diagram itself: nodes, edges, scroll choreography and the ASCII view.
 *
 * Its words arrive as props from the CMS section above it. They used to be read
 * straight from the Notion mirror here, which printed the quote twice (once
 * from the mirror, once from the CMS row) and made the ASCII view ignore the
 * editor's field entirely.
 */
export default function EcosystemMap({ ascii }: { ascii: string }) {
  const [view, setView] = useState<'map' | 'ascii'>('map')
  const [hovered, setHovered] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (view !== 'map' || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      const prep = (sel: string) =>
        gsap.utils.toArray<SVGPathElement>(sel).forEach((p) => {
          const len = p.getTotalLength()
          gsap.set(p, { strokeDasharray: len, strokeDashoffset: len })
        })
      // dashed edges keep their dash pattern; reveal them with opacity instead
      prep('.e-l1')
      prep('.e-l2')
      prep('.e-handoff')
      gsap.set('.e-dashed', { opacity: 0 })

      // soft fade-ins only — no scaling or bouncing
      const fade = { opacity: 0, y: 6 }

      gsap
        .timeline({
          defaults: { ease: 'power2.out' },
          scrollTrigger: { trigger: rootRef.current, start: 'top 72%', once: true },
        })
        // the source of everything
        .from('.n-l1', { ...fade, duration: 0.4 })
        .from('.api-glow', { opacity: 0, duration: 0.4 }, '<0.1')
        // energy flows down to the three products
        .to('.e-l1', { strokeDashoffset: 0, duration: 0.35, stagger: 0.08, ease: 'power1.inOut' }, '-=0.2')
        .from('.n-l2', { ...fade, duration: 0.4, stagger: 0.08 }, '-=0.35')
        // second hop: design + build
        .to('.e-l2', { strokeDashoffset: 0, duration: 0.3, stagger: 0.07, ease: 'power1.inOut' }, '-=0.12')
        .from('.n-l3', { ...fade, duration: 0.4, stagger: 0.07 }, '-=0.3')
        // the handoff arrow
        .to('.e-handoff', { strokeDashoffset: 0, duration: 0.25, ease: 'power1.inOut' }, '-=0.12')
        // Claude.ai ripples out to the apps it powers
        .from('.eco-label', { opacity: 0, duration: 0.35 })
        .to('.e-dashed', { opacity: 1, duration: 0.4, stagger: 0.05 }, '<')
        .from('.n-l4', { ...fade, duration: 0.4, stagger: 0.06 }, '-=0.35')
        // then the system comes alive
        .from('.flow-dots', { opacity: 0, duration: 0.4 }, '-=0.15')
    }, rootRef)
    return () => ctx.revert()
  }, [view])

  return (
    <div ref={rootRef}>
      <Reveal delay={0.05}>
        {/* how to read the map */}
        <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3 text-sm text-muted">
          <span className="font-mono text-[11px] tracking-[0.25em] text-faint uppercase">how to read it</span>
          <span className="flex items-center gap-2.5">
            <svg width="34" height="8" aria-hidden>
              <line x1="0" y1="4" x2="26" y2="4" stroke="var(--color-coral)" strokeWidth="1.8" />
              <path d="M26 1 L33 4 L26 7 z" fill="var(--color-coral)" />
            </svg>
            powers / builds on
          </span>
          <span className="flex items-center gap-2.5">
            <svg width="34" height="8" aria-hidden>
              <line x1="0" y1="4" x2="34" y2="4" stroke="color-mix(in srgb, var(--color-peach) 60%, transparent)" strokeWidth="1.4" strokeDasharray="5 5" />
            </svg>
            also powers
          </span>
          <span className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-coral shadow-[0_0_10px_color-mix(in_srgb,var(--color-coral)_70%,transparent)]" />
            the shared engine (API)
          </span>
        </div>
      </Reveal>

      <Reveal delay={0.1}>
        <div className="mt-8 flex justify-end">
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
                    className="absolute inset-0 rounded-full bg-coral"
                  />
                )}
                <span className="relative">{v}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="card relative mt-4 overflow-hidden rounded-3xl">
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
                  className="mx-auto block h-auto w-full min-w-[560px] max-w-3xl p-4 md:p-8"
                  role="img"
                  aria-label="Diagram of how Claude products connect: Claude API powers Claude.ai, Claude Code and Claude Mythos; Claude.ai leads to Claude Design which hands off to Claude Code to build the code; Claude.ai also powers Claude in Chrome, Excel, PowerPoint and Cowork."
                >
                  <defs>
                    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                      <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--color-coral)" />
                    </marker>
                    <filter id="soft-glow" x="-80%" y="-80%" width="260%" height="260%">
                      <feGaussianBlur stdDeviation="16" />
                    </filter>
                  </defs>

                  {/* breathing halo behind the API node */}
                  <ellipse className="api-glow" cx={500} cy={70} rx={125} ry={48} fill="var(--color-coral)" filter="url(#soft-glow)" />

                  {/* connectors */}
                  {EDGES.map((e) => (
                    <path
                      key={`${e.from}-${e.to}`}
                      className={e.cls}
                      d={e.d}
                      fill="none"
                      stroke={e.cls === 'e-dashed' ? 'color-mix(in srgb, var(--color-peach) 30%, transparent)' : 'color-mix(in srgb, var(--color-coral) 50%, transparent)'}
                      strokeWidth={e.wide ? 2.2 : e.cls === 'e-dashed' ? 1.3 : 1.6}
                      strokeDasharray={e.cls === 'e-dashed' ? '5 6' : undefined}
                      markerEnd={e.arrow ? 'url(#arrow)' : undefined}
                      style={{ opacity: edgeOpacity(e, hovered), transition: 'opacity 0.3s ease' }}
                    />
                  ))}

                  {/* travelling flow dots */}
                  <g className="flow-dots">
                    {FLOWS.map((f, i) => (
                      <circle key={i} r={f.r} fill="var(--color-peach)" opacity={f.r > 3 ? 0.95 : 0.65}>
                        <animateMotion dur={f.dur} begin={f.begin} repeatCount="indefinite" path={f.d} />
                      </circle>
                    ))}
                  </g>

                  {/* nodes */}
                  {NODES.map((n) => (
                    <Node key={n.id} node={n} hovered={hovered} onHover={setHovered} />
                  ))}

                  <text
                    className="eco-label"
                    x={70}
                    y={552}
                    fill="var(--color-muted)"
                    fontSize={14}
                    fontFamily="JetBrains Mono, monospace"
                    letterSpacing="2"
                    style={{ opacity: hovered && hovered !== 'ai' ? 0.2 : 1, transition: 'opacity 0.3s ease' }}
                  >
                    Claude.ai also powers:
                  </text>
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
                <pre className="font-mono text-[11px] leading-relaxed text-code/90 md:text-[13px]">
                  {ascii}
                </pre>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Reveal>
    </div>
  )
}
