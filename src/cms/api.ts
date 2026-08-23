/**
 * The browser's half of the write path — one typed function per operation the
 * admin UI can perform, each hitting `/api/cms/*`.
 *
 * Every call goes through `request`, so an expired session is reported the
 * same way everywhere instead of each screen inventing its own handling.
 * Offering a button is a courtesy; the server re-checks every capability.
 */

import type { PageProperties } from '@shared/content'
import type {
  ActivityEvent,
  ActivityKind,
  ChangeTarget,
  Destination,
  LibraryImage,
  PageEnvelope,
  PageSummary,
  PendingChange,
  PersonSummary,
  QueueCounts,
  SessionUser,
  SharedEnvelope,
} from './types'
import type { Role } from './roles'

export class CmsError extends Error {
  code?: string
}

async function request<T>(route: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api/cms/${route}`, { credentials: 'same-origin', ...init })
  } catch {
    throw new CmsError(
      'Can’t reach the editor. The CMS saves through the dev server — make sure `npm run dev` is running.',
    )
  }

  if (res.status === 401) throw new CmsError('Your session has expired. Please sign in again.')

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok) {
    const err = new CmsError((data.error as string) ?? 'Something went wrong.')
    if (typeof data.code === 'string') err.code = data.code
    throw err
  }
  return data as T
}

const post = <T = { ok: true }>(route: string, body: unknown) =>
  request<T>(route, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })

/** How a save landed: straight onto the site, into the queue, or refused. */
export type SaveMode = 'live' | 'staged' | 'reverted' | 'blocked'

/* --------------------------------- session --------------------------------- */

export const getSession = () =>
  request<{ enabled: boolean; user: SessionUser | null }>('session')

/** Returns state instead of throwing: a wrong password shows next to the field. */
export const signIn = (username: string, password: string) =>
  post<{ ok: boolean; error?: string; user?: SessionUser }>('sign-in', { username, password })

export const signOut = () => post('sign-out', {})

/* ---------------------------------- reads ---------------------------------- */

export const listPages = () => request<{ pages: PageSummary[] }>('pages').then((r) => r.pages)

export const getPage = (slug: string) =>
  request<PageEnvelope>(`page?slug=${encodeURIComponent(slug)}`)

export const getNav = () => request<SharedEnvelope>('nav')
export const getFooter = () => request<SharedEnvelope>('footer')

export const listImages = () => request<{ images: LibraryImage[] }>('images').then((r) => r.images)

export const listDestinations = () =>
  request<{ destinations: Destination[] }>('destinations').then((r) => r.destinations)

/* ------------------------------ page lifecycle ------------------------------ */

export const createPage = (slug: string, title: string, description = '') =>
  post<{ slug: string }>('create-page', { slug, title, description })

export const savePageMeta = (
  slug: string,
  meta: {
    title: string
    description: string
    published: boolean
    /** every page-level property, raw — the store validates and defaults them away */
    properties?: PageProperties | Record<string, unknown>
  },
) => post<{ mode: SaveMode }>('save-page-meta', { slug, ...meta })

export const deletePage = (slug: string) => post('delete-page', { slug })

/* --------------------------------- sections --------------------------------- */

export interface RowPatch {
  content: unknown
  visible: boolean
  background?: string
  reveal?: boolean
}

export const addSection = (slug: string, type: string) =>
  post<{ id: string }>('add-section', { slug, type }).then((r) => r.id)

export const saveSection = (slug: string, id: string, row: RowPatch) =>
  post<{ mode: SaveMode }>('save-section', { slug, id, row })

export const moveSection = (slug: string, id: string, direction: 'up' | 'down') =>
  post<{ mode: SaveMode }>('move-section', { slug, id, direction })

export const deleteSection = (slug: string, id: string) =>
  post<{ mode: SaveMode }>('delete-section', { slug, id })

/* ----------------------------- shared blocks ----------------------------- */

export const saveNav = (content: unknown) => post<{ mode: SaveMode }>('save-nav', { content })
export const setNavVisible = (visible: boolean) =>
  post<{ mode: SaveMode }>('set-nav-visible', { visible })
export const saveFooter = (content: unknown) => post<{ mode: SaveMode }>('save-footer', { content })
export const setFooterVisible = (visible: boolean) =>
  post<{ mode: SaveMode }>('set-footer-visible', { visible })

/* -------------------------------- the queue -------------------------------- */

export const getQueue = () =>
  request<{ changes: PendingChange[]; counts: QueueCounts }>('queue')

export const getMyCounts = () => request<{ counts: QueueCounts }>('my-queue').then((r) => r.counts)

export const submitChange = (target: ChangeTarget) => post('submit-change', { target })
export const withdrawChange = (target: ChangeTarget) => post('withdraw-change', { target })
export const approveChange = (target: ChangeTarget) => post('approve-change', { target })
export const rejectChange = (target: ChangeTarget, reason: string) =>
  post('reject-change', { target, reason })
export const discardChange = (target: ChangeTarget) => post('discard-change', { target })

/* --------------------------------- people --------------------------------- */

export const listPeople = () =>
  request<{ people: PersonSummary[]; owner: { username: string } }>('people')

export const addPerson = (input: {
  username: string
  name: string
  password: string
  roles: Role[]
}) => post<{ person: PersonSummary }>('person-add', input)

export const setPersonRoles = (id: string, roles: Role[]) =>
  post<{ person: PersonSummary }>('person-roles', { id, roles })

export const setPersonActive = (id: string, active: boolean) =>
  post<{ person: PersonSummary }>('person-active', { id, active })

export const resetPersonPassword = (id: string, password: string) =>
  post('person-password', { id, password })

export const changeOwnPassword = (current: string, next: string) =>
  post('change-password', { current, next })

/* --------------------------------- activity --------------------------------- */

export const getActivity = (options: { kinds?: ActivityKind[]; before?: string } = {}) => {
  const params = new URLSearchParams()
  if (options.kinds?.length) params.set('kinds', options.kinds.join(','))
  if (options.before) params.set('before', options.before)
  const qs = params.toString()
  return request<{ events: ActivityEvent[]; nextDay: string | null }>(
    `activity${qs ? `?${qs}` : ''}`,
  )
}

/* --------------------------------- uploads --------------------------------- */

/** Never throws on a rejected file — the editor gets a sentence, not a crash. */
export const uploadImage = (file: File) =>
  request<{ ok: boolean; src?: string; error?: string }>(
    `upload?filename=${encodeURIComponent(file.name)}`,
    { method: 'POST', body: file },
  )
