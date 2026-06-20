import Nav from '../components/Nav'
import Hero from '../components/Hero'
import ProductsOverview from '../components/ProductsOverview'
import UseCaseMatrix from '../components/UseCaseMatrix'
import EcosystemMap from '../components/EcosystemMap'
import KnowledgeGallery from '../components/KnowledgeGallery'
import References from '../components/References'
import IdeasToDo from '../components/IdeasToDo'
import Footer from '../components/Footer'
import Section from '../components/ui/Section'
import Reveal from '../components/ui/Reveal'

export default function Home() {
  return (
    <>
      <Nav />
      <main>
        <Hero />

        <Section
          id="products"
          kicker="01 — the lineup"
          title="Claude, everywhere you work"
          lead="Claude shows up as many different tools — a chat app, a terminal, a browser helper, and more. Here's the whole lineup on the left, and a quick “which one do I use for…” guide on the right."
        >
          {/* Widen these two tables beyond the section's max-w-7xl column.
              The parent Section is centered at max-w-7xl (80rem); this breaks
              out to a wider centered band on large screens via 50vw centering,
              clamped so it never exceeds the viewport (no horizontal overflow). */}
          <div className="mt-14 mx-auto w-full max-w-[88rem] 2xl:w-[min(96rem,calc(100vw-3rem))] 2xl:max-w-none 2xl:relative 2xl:left-1/2 2xl:-translate-x-1/2">
            <div className="grid grid-cols-1 items-stretch gap-8 xl:grid-cols-2">
              <ProductsOverview />
              <UseCaseMatrix />
            </div>
          </div>
        </Section>

        <Section
          id="ecosystem"
          kicker="02 — connections"
          title="Ecosystem Map"
          lead="These tools aren't separate products — they share one brain (the Claude API) and hand work off to each other. This map shows how they connect."
        >
          <EcosystemMap />
        </Section>

        <Section
          id="knowledge"
          kicker="03 — the field notes"
          title="What we should know"
          lead="Start here. Each card opens a deeper, hands-on guide — Claude Code and Claude Design are the most complete so far. The status pill tells you how finished each one is."
        >
          <KnowledgeGallery />
        </Section>

        <Section
          id="notes"
          kicker="04 — appendix"
          title="References & Ideas"
          lead="Extra material — source links and a running scratchpad of ideas, skills, and open questions. Tap a heading to expand it."
        >
          <Reveal className="mt-14 space-y-6">
            <References />
            <IdeasToDo />
          </Reveal>
        </Section>
      </main>
      <Footer />
    </>
  )
}
