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

        <Section id="products" kicker="01 — the lineup" title="Claude, everywhere you work">
          <div className="mt-14 grid grid-cols-1 items-stretch gap-8 xl:grid-cols-2">
            <ProductsOverview />
            <UseCaseMatrix />
          </div>
        </Section>

        <Section id="ecosystem" kicker="02 — connections" title="Ecosystem Map">
          <EcosystemMap />
        </Section>

        <Section id="knowledge" kicker="03 — the field notes" title="What we should know">
          <KnowledgeGallery />
        </Section>

        <Section id="notes" kicker="04 — appendix" title="References & Ideas">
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
