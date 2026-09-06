/**
 * The progress tracker's view of the site — now derived from the CMS.
 *
 * A page opts into being tracked by carrying a `progressId` (set in the editor
 * under "Where it lives"), so adding a lesson adds a trackable module with no
 * code change. The id is deliberately NOT the slug: it is a row in someone's
 * Supabase `module_progress` table, and renaming a page must not erase their
 * record of having finished it.
 *
 * This module stays as the one import site for the rest of the app — the
 * derivation itself lives in `@shared/progress`, which is pure and tested
 * against pages passed in rather than a bundle.
 */

import { allPublishedPages } from './cms'
import { progressModulesFrom } from '@shared/progress'

export type { ProgressModule, ProgressState } from '@shared/progress'
export {
  progressStates,
  progressStateToPercent,
  progressStateLabel,
  PRODUCT_GROUP,
} from '@shared/progress'

/**
 * The three setup steps the installation lesson walks through.
 *
 * Not derived from the CMS: these are the ids the old installation component
 * keys its bodies and commands off, so they are structure rather than content.
 * The lesson's real words now live in the `install_steps` block on the
 * `installation-init` page — this stays only until that component is retired.
 */
export interface InstallationStep {
  id: 'install' | 'sign-in' | 'open-project'
  label: string
}

export const installationSteps: InstallationStep[] = [
  { id: 'install', label: 'Install Claude Code' },
  { id: 'sign-in', label: 'Sign in to your account' },
  { id: 'open-project', label: 'Open it in your project' },
]

export const progressModules = progressModulesFrom(allPublishedPages())

export const progressModuleById = (moduleId: string) =>
  progressModules.find((module) => module.id === moduleId)
