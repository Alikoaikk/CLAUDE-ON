import { knowledgeCards, type KnowledgeCard } from './content'
import { codeSections } from './subpages'

export type ProgressState = 'Not started' | 'In progress' | 'Done'

export interface ProgressModule {
  id: string
  title: string
  description: string
  path: string
  group: 'product' | 'claude-code'
}

export const progressStates: ProgressState[] = ['Not started', 'In progress', 'Done']

/** The three beginner steps to get Claude Code running, used by InstallationInitPage.
 *  Labels live here; the bodies/commands are curated in the component. */
export interface InstallationStep {
  id: 'install' | 'sign-in' | 'open-project'
  label: string
}

export const installationSteps: InstallationStep[] = [
  { id: 'install', label: 'Install Claude Code' },
  { id: 'sign-in', label: 'Sign in to your account' },
  { id: 'open-project', label: 'Open it in your project' },
]

export const productModules: ProgressModule[] = knowledgeCards.map((card: KnowledgeCard) => ({
  id: card.path.replace(/^\//, ''),
  title: card.name,
  description: `Open the ${card.name} guide.`,
  path: card.path,
  group: 'product',
}))

export const claudeCodeModules: ProgressModule[] = codeSections
  .filter((section) => !/test/i.test(section.slug))
  .map((section) => ({
    id: section.slug,
    title: section.name,
    description: section.description,
    path: `/claude-code/${section.slug}`,
    group: 'claude-code',
  }))

export const progressModules: ProgressModule[] = [...productModules, ...claudeCodeModules]

export const progressModuleById = (moduleId: string) =>
  progressModules.find((module) => module.id === moduleId)

export const progressStateToPercent = (state?: ProgressState) =>
  state === 'Done' ? 100 : state === 'In progress' ? 50 : 0

export const progressStateLabel = (state?: ProgressState) => state ?? 'Not started'
