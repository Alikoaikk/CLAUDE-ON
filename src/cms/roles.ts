/**
 * Roles and capabilities. Stated ONCE, here — a capability check written
 * inline in a form is a rule enforced in one place out of eleven.
 *
 * **No node imports in this module.** Client components (the chrome) need to
 * know what the signed-in person may reach so they stop offering links that
 * would only bounce. Offering is a courtesy, never the enforcement — every
 * server route re-checks. (spec §8.4)
 */

export type Role = 'super_admin' | 'authorizer' | 'editor' | 'viewer' | 'manager'

export type Capability =
  | 'view_content'
  | 'edit_content'
  | 'upload_media'
  | 'review'
  | 'view_queue'
  | 'manage_users'
  | 'view_activity'

export const ROLES: readonly Role[] = ['super_admin', 'authorizer', 'editor', 'viewer', 'manager']

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: 'Super User',
  authorizer: 'Authorizer',
  editor: 'Editor',
  viewer: 'Viewer',
  manager: 'Manager',
}

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  super_admin:
    'Edits and approves at the same time — their own changes go on the site immediately. Also keeps the accounts and reads the activity log.',
  authorizer:
    'Reviews work waiting for approval, compares it with what is live now, and approves or sends it back. Reads every page but changes none of them.',
  editor:
    'Writes and deletes content and uploads pictures. Anything the public would see waits for an Authorizer or a Super User to approve it.',
  viewer:
    'Reads the pages and every field on them, and changes nothing. No save button, no upload, no approval.',
  manager:
    'Looks after accounts: adds people, deactivates them, and changes passwords. Can read what is waiting for approval and who wrote it, but opens no page and decides nothing.',
}

/**
 * The matrix. `edit_content` is deliberately coarse — words, pictures,
 * colours, order, adding and deleting. `view_queue` sees; `review` decides.
 * Manager has no `view_content` by definition, not by oversight: a Manager
 * who could open a page would have the whole editor.
 */
const ROLE_CAPABILITIES: Record<Role, readonly Capability[]> = {
  super_admin: [
    'view_content',
    'edit_content',
    'upload_media',
    'review',
    'view_queue',
    'manage_users',
    'view_activity',
  ],
  authorizer: ['view_content', 'review', 'view_queue'],
  editor: ['view_content', 'edit_content', 'upload_media'],
  viewer: ['view_content'],
  // Reads the queue and the log — who wrote what, and what happened — while
  // opening no page and deciding nothing.
  manager: ['manage_users', 'view_queue', 'view_activity'],
}

/** The signed-in person, as every screen and every action sees them. */
export interface Actor {
  id: string
  username: string
  name: string
  roles: Role[]
}

export function capabilitiesOf(roles: readonly Role[]): Capability[] {
  const out = new Set<Capability>()
  for (const role of roles) for (const cap of ROLE_CAPABILITIES[role] ?? []) out.add(cap)
  return [...out]
}

export const can = (actor: Actor | null, cap: Capability): boolean =>
  actor !== null && capabilitiesOf(actor.roles).includes(cap)

export const isSuper = (actor: Actor | null): boolean =>
  actor !== null && actor.roles.includes('super_admin')

/**
 * A Super User edits and approves at the same time, so their own saves go on
 * the site immediately instead of queueing behind a reviewer who would only
 * be themselves. Stated here rather than inline in the write path, because it
 * is a fact about the role — the one place a capability check belongs.
 *
 * It does NOT bypass a LOCK: a block somebody else has unapproved work on
 * stays theirs until that change is approved, sent back or discarded. One
 * rule, no theft. (spec §9.5)
 */
export const publishesDirectly = (actor: Actor | null): boolean => isSuper(actor)

/**
 * A person holding both editor and authorizer is a real combination — which is
 * why the rule takes the change as well as the actor: approving your own work
 * is refused for everyone but a Super User.
 */
export const canApprove = (actor: Actor | null, change: { authorId: string }): boolean =>
  can(actor, 'review') && (isSuper(actor) || actor!.id !== change.authorId)

/**
 * Where to send someone whose account cannot use this screen. `null` is the
 * important case: an account whose roles were all removed has nowhere to be
 * sent, and a guard that redirected anyway would spin — the shell answers
 * `null` with a plain "this account cannot reach anything" panel, which is a
 * page and not a loop.
 */
export function landingFor(actor: Actor | null): string | null {
  if (can(actor, 'view_content')) return '/admin'
  if (can(actor, 'view_queue')) return '/admin/review'
  if (can(actor, 'manage_users')) return '/admin/people'
  if (can(actor, 'view_activity')) return '/admin/activity'
  return null
}

/** One screen-offer rule worn by every piece of chrome, so it cannot drift. */
export interface ScreenOffer {
  href: string
  label: string
  cap: Capability | null // null = any signed-in account
}

export function visibleScreens(actor: Actor | null): ScreenOffer[] {
  const all: ScreenOffer[] = [
    { href: '/admin', label: 'Pages', cap: 'view_content' },
    { href: '/admin/review', label: 'Review', cap: 'view_queue' },
    { href: '/admin/people', label: 'People', cap: 'manage_users' },
    { href: '/admin/activity', label: 'Activity', cap: 'view_activity' },
    { href: '/admin/profile', label: 'Profile', cap: null },
  ]
  return all.filter((s) => s.cap === null || can(actor, s.cap))
}

/**
 * "What happens when I save?" — not the same answer for everybody, and a
 * sentence that is right for one role and wrong for another is worse than
 * none. (spec §10.1)
 */
export function saveOutcomeSentence(actor: Actor | null): string | null {
  if (!can(actor, 'edit_content')) return null
  if (publishesDirectly(actor)) {
    return 'You edit and approve at the same time: everything you save goes on the site immediately.'
  }
  const stages =
    'Edits that would change what the public can see go to Review first; everything on an unpublished page, or hidden, saves directly.'
  return can(actor, 'review')
    ? `${stages} Your own submissions need another reviewer.`
    : stages
}
