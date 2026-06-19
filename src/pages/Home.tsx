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
          <div className="mt-14 grid grid-cols-1 items-stretch gap-8 xl:grid-cols-2">
            <ProductsOverview />
            <UseCaseMatrix />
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
