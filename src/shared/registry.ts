import type { ComponentType } from 'react'
import type { SectionContent, SectionType } from './content'

import Hero from '@web/sections/Hero'
import SectionIntro from '@web/sections/SectionIntro'
import ProductsTable from '@web/sections/ProductsTable'
import UseCaseTable from '@web/sections/UseCaseTable'
import EcosystemMapSection from '@web/sections/EcosystemMapSection'
import KnowledgeGallery from '@web/sections/KnowledgeGallery'
import CardGrid from '@web/sections/CardGrid'
import Steps from '@web/sections/Steps'
import StatRow from '@web/sections/StatRow'
import Callout from '@web/sections/Callout'
import ReferenceList from '@web/sections/ReferenceList'
import IdeaBoard from '@web/sections/IdeaBoard'
import RichText from '@web/sections/RichText'
import MediaFeature from '@web/sections/MediaFeature'
import TextBlock from '@web/sections/TextBlock'
import Faq from '@web/sections/Faq'
import Timeline from '@web/sections/Timeline'
import CodeSample from '@web/sections/CodeSample'
import Quote from '@web/sections/Quote'
import LogoStrip from '@web/sections/LogoStrip'
import PricingTable from '@web/sections/PricingTable'
import CtaBanner from '@web/sections/CtaBanner'
import Gallery from '@web/sections/Gallery'
import VideoEmbed from '@web/sections/VideoEmbed'
import FeatureList from '@web/sections/FeatureList'
import TeamGrid from '@web/sections/TeamGrid'
import LessonPath from '@web/sections/LessonPath'
import ProgressMarker from '@web/sections/ProgressMarker'
import InstallSteps from '@web/sections/InstallSteps'
import ModelMatrix from '@web/sections/ModelMatrix'
import Nav from '@web/sections/Nav'
import Footer from '@web/sections/Footer'

/**
 * `mode` is documentation only — declared here, never an editor field, and it
 * does not drive styling: every section component hardcodes its own background
 * and text classes. It records what each type is *supposed* to be. (design.md §4)
 */
export type SectionMode = 'primary' | 'secondary' | 'tertiary'

interface RegistryEntry<T extends SectionType> {
  Component: ComponentType<SectionContent[T]>
  mode: SectionMode
  /**
   * Two adjacent sections of the same type read as one band: the second drops
   * its top padding.
   */
  runsOn?: boolean
}

type Registry = { [T in SectionType]: RegistryEntry<T> }

export const SECTION_REGISTRY: Registry = {
  hero: { Component: Hero, mode: 'primary' },
  // an intro is the opening of a band — the section under it is the band's body
  section_intro: { Component: SectionIntro, mode: 'primary' },
  products_table: { Component: ProductsTable, mode: 'secondary', runsOn: true },
  use_case_table: { Component: UseCaseTable, mode: 'secondary', runsOn: true },
  ecosystem_map: { Component: EcosystemMapSection, mode: 'primary' },
  knowledge_gallery: { Component: KnowledgeGallery, mode: 'secondary' },
  card_grid: { Component: CardGrid, mode: 'secondary', runsOn: true },
  steps: { Component: Steps, mode: 'secondary' },
  stat_row: { Component: StatRow, mode: 'tertiary' },
  callout: { Component: Callout, mode: 'tertiary', runsOn: true },
  reference_list: { Component: ReferenceList, mode: 'tertiary', runsOn: true },
  idea_board: { Component: IdeaBoard, mode: 'tertiary', runsOn: true },
  rich_text: { Component: RichText, mode: 'secondary' },
  // alternating features stacked back to back are one band, not several
  media_feature: { Component: MediaFeature, mode: 'primary', runsOn: true },
  text_block: { Component: TextBlock, mode: 'secondary', runsOn: true },
  faq: { Component: Faq, mode: 'secondary' },
  timeline: { Component: Timeline, mode: 'secondary' },
  // a run of samples is a walkthrough — one block of instructions
  code_sample: { Component: CodeSample, mode: 'secondary', runsOn: true },
  quote: { Component: Quote, mode: 'primary', runsOn: true },
  logo_strip: { Component: LogoStrip, mode: 'tertiary' },
  pricing_table: { Component: PricingTable, mode: 'secondary' },
  cta_banner: { Component: CtaBanner, mode: 'primary' },
  gallery: { Component: Gallery, mode: 'secondary', runsOn: true },
  video_embed: { Component: VideoEmbed, mode: 'primary' },
  feature_list: { Component: FeatureList, mode: 'secondary', runsOn: true },
  team_grid: { Component: TeamGrid, mode: 'secondary' },
  // one spine per course: a second one under the first would be a second course
  lesson_path: { Component: LessonPath, mode: 'primary' },
  progress_marker: { Component: ProgressMarker, mode: 'tertiary' },
  // a run of step blocks is one walkthrough split by subject
  install_steps: { Component: InstallSteps, mode: 'secondary', runsOn: true },
  model_matrix: { Component: ModelMatrix, mode: 'secondary' },
  nav: { Component: Nav, mode: 'primary' },
  footer: { Component: Footer, mode: 'primary' },
}
