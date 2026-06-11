import { motion } from 'motion/react'
import { Quote, TriangleAlert } from 'lucide-react'
import SubpageLayout from '../components/SubpageLayout'
import Reveal from '../components/ui/Reveal'
import { claudeDesign as d } from '../data/subpages'

interface Option {
  name: string
  desc: string
  icon: string
}

function OptionGrid({ options, cols = 3 }: { options: Option[]; cols?: 2 | 3 | 4 | 5 }) {
  const colCls = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4', 5: 'sm:grid-cols-2 lg:grid-cols-5' }[cols]
  return (
    <div className={`mt-6 grid grid-cols-1 gap-4 ${colCls}`}>
      {options.map((o, i) => (
        <motion.div
          key={o.name}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ type: 'spring', stiffness: 160, damping: 18, delay: i * 0.07 }}
          whileHover={{ y: -4 }}
          className="glass liquid rounded-2xl p-5 transition-colors hover:border-coral/35"
        >
          <span className="text-2xl">{o.icon}</span>
          <h4 className="mt-3 font-semibold text-ink">{o.name}</h4>
          {o.desc && <p className="mt-1.5 text-sm leading-relaxed text-muted">{o.desc}</p>}
        </motion.div>
      ))}
    </div>
  )
}

function Analogy({ children }: { children: React.ReactNode }) {
  return (
    <Reveal className="mt-6">
      <blockquote className="flex items-start gap-4 rounded-2xl border-l-2 border-coral bg-coral/[0.05] px-6 py-5">
        <Quote size={18} className="mt-1 shrink-0 text-coral" />
        <p className="text-muted italic">
          <strong className="text-ink not-italic">Analogy:</strong> {children}
        </p>
      </blockquote>
    </Reveal>
  )
}

function SubHeading({ icon, children }: { icon?: string; children: React.ReactNode }) {
  return (
    <Reveal className="mt-20">
      <h2 className="flex items-center gap-3 font-display text-3xl font-medium tracking-tight text-ink md:text-4xl">
        {icon && <span>{icon}</span>}
        {children}
      </h2>
      <span className="mt-4 block h-px w-24 bg-gradient-to-r from-coral to-transparent" />
    </Reveal>
  )
}

export default function ClaudeDesignPage() {
  return (
    <SubpageLayout
      icon={d.icon}
      title={d.title}
      subtitle={`— ${d.subtitle}`}
      status={d.status}
      notionUrl={d.notionUrl}
      crumbs={[{ label: 'Claude-ON', to: '/' }]}
    >
      {/* what is it */}
      <Reveal>
        <div className="glass rounded-3xl p-8 md:p-10">
          <h2 className="font-display text-2xl font-medium text-ink">{d.what.heading}</h2>
          <p className="mt-4 text-lg leading-relaxed text-muted">{d.what.text}</p>
        </div>
      </Reveal>

      {/* starting a new project */}
      <SubHeading icon={d.newProject.icon}>{d.newProject.heading}</SubHeading>
      <Reveal className="mt-5">
        <p className="text-muted">{d.newProject.lead}</p>
      </Reveal>
      <OptionGrid options={d.newProject.options} cols={3} />

      {/* prototype */}
      <SubHeading icon={d.prototype.icon}>{d.prototype.heading}</SubHeading>
      <Reveal className="mt-5">
        <p className="text-muted">{d.prototype.lead}</p>
      </Reveal>
      <OptionGrid options={d.prototype.options} cols={2} />

      {/* design system */}
      <SubHeading icon={d.designSystem.icon}>{d.designSystem.heading}</SubHeading>
      <Reveal className="mt-5">
        <p className="whitespace-pre-line text-muted">{d.designSystem.lead}</p>
      </Reveal>
      <OptionGrid options={d.designSystem.options} cols={3} />
      <Analogy>{d.designSystem.analogy}</Analogy>

      {/* wireframe mode */}
      <SubHeading icon={d.wireframe.icon}>{d.wireframe.heading}</SubHeading>

      <Reveal className="mt-8">
        <h3 className="font-display text-xl font-medium text-ink">What it is</h3>
        <p className="mt-3 leading-relaxed text-muted">{d.wireframe.whatItIs}</p>
      </Reveal>
      <Analogy>{d.wireframe.analogy}</Analogy>

      <Reveal className="mt-14">
        <h3 className="font-display text-xl font-medium text-ink">{d.wireframe.communicate.heading}</h3>
        <p className="mt-3 text-muted">{d.wireframe.communicate.lead}</p>
      </Reveal>
      <OptionGrid options={d.wireframe.communicate.options} cols={4} />

      <Reveal className="mt-14">
        <h3 className="font-display text-xl font-medium text-ink">{d.wireframe.produces.heading}</h3>
        <ul className="mt-4 space-y-2.5">
          {d.wireframe.produces.items.map((item) => (
            <li key={item} className="flex items-start gap-3 text-muted">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral/70" />
              {item}
            </li>
          ))}
        </ul>
      </Reveal>

      <Reveal className="mt-14">
        <h3 className="font-display text-xl font-medium text-ink">{d.wireframe.editing.heading}</h3>
        <p className="mt-3 text-muted">{d.wireframe.editing.lead}</p>
      </Reveal>
      <OptionGrid options={d.wireframe.editing.options} cols={4} />

      <Reveal className="mt-14">
        <h3 className="font-display text-xl font-medium text-ink">{d.wireframe.exporting.heading}</h3>
        <p className="mt-3 text-muted">{d.wireframe.exporting.lead}</p>
      </Reveal>
      <OptionGrid options={d.wireframe.exporting.options} cols={5} />

      <Reveal className="mt-14">
        <h3 className="font-display text-xl font-medium text-ink">{d.wireframe.utilities.heading}</h3>
        <ul className="mt-4 space-y-3">
          {d.wireframe.utilities.items.map((item, i) => (
            <motion.li
              key={item}
              initial={{ opacity: 0, x: -16 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08, duration: 0.45 }}
              className="flex items-start gap-3 leading-relaxed text-muted"
            >
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral/70" />
              {item}
            </motion.li>
          ))}
        </ul>
      </Reveal>

      {/* one important thing */}
      <Reveal className="mt-20">
        <div className="rounded-3xl border border-red-400/30 bg-red-400/[0.05] p-8">
          <h3 className="flex items-center gap-3 font-display text-2xl font-medium text-red-300">
            <TriangleAlert size={22} />
            {d.importantThing.heading}
          </h3>
          <p className="mt-4 leading-relaxed text-muted">
            <strong className="text-ink">High Fidelity works best when you already have a Design System set up.</strong>{' '}
            Without it, Claude will still generate polished visuals but they won't match any specific
            brand. So if you're working on a real project, set up the Design System first, wireframe
            second, then go High Fidelity.
          </p>
        </div>
      </Reveal>
    </SubpageLayout>
  )
}
