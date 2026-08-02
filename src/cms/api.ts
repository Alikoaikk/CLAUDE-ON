/**
 * The browser's half of the write path — one typed function per operation the
 * admin UI can perform, each hitting `/api/cms/*`.
 *
 * Every call goes through `request`, so a expired session is reported the same
 * way everywhere instead of each screen inventing its own handling.
 */

import type { Destination, LibraryImage, PageSummary } from './types'
import type { StoredPage, StoredShared } from '@shared/content'

export class CmsError extends Error {}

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
  if (!res.ok) throw new CmsError((data.error as string) ?? 'Something went wrong.')
  return data as T
}

const post = <T>(route: string, body: unknown) =>
  request<T>(route, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })

/* --------------------------------- session --------------------------------- */

export const getSession = () => request<{ signedIn: boolean; enabled: boolean }>('session')

/** Returns state instead of throwing: a wrong password shows next to the field. */
export const signIn = (password: string) =>
  post<{ ok: boolean; error?: string }>('sign-in', { password })

export const signOut = () => post<{ ok: true }>('sign-out', {})

/* ---------------------------------- reads ---------------------------------- */

export const listPages = () => request<{ pages: PageSummary[] }>('pages').then((r) => r.pages)

export const getPage = (slug: string) =>
  request<{ page: StoredPage | null }>(`page?slug=${encodeURIComponent(slug)}`).then((r) => r.page)

export const getNav = () => request<{ nav: StoredShared | null }>('nav').then((r) => r.nav)

export const listImages = () => request<{ images: LibraryImage[] }>('images').then((r) => r.images)

export const listDestinations = () =>
  request<{ destinations: Destination[] }>('destinations').then((r) => r.destinations)

/* ------------------------------ page lifecycle ------------------------------ */

export const createPage = (slug: string, title: string, description = '') =>
  post<{ slug: string }>('create-page', { slug, title, description })

export const updatePageMeta = (slug: string, title: string, description: string) =>
  post('update-page-meta', { slug, title, description })

export const setPublished = (slug: string, published: boolean) =>
  post('set-published', { slug, published })

export const deletePage = (slug: string) => post('delete-page', { slug })

/* --------------------------------- sections --------------------------------- */

export const addSection = (slug: string, type: string) =>
  post<{ id: string }>('add-section', { slug, type }).then((r) => r.id)

export const saveSection = (slug: string, id: string, content: unknown) =>
  post('save-section', { slug, id, content })

export const setSectionVisible = (slug: string, id: string, visible: boolean) =>
  post('set-section-visible', { slug, id, visible })

export const moveSection = (slug: string, id: string, direction: 'up' | 'down') =>
  post('move-section', { slug, id, direction })

export const deleteSection = (slug: string, id: string) => post('delete-section', { slug, id })

/* ------------------------------- shared nav ------------------------------- */

export const saveNav = (content: unknown) => post('save-nav', { content })
export const setNavVisible = (visible: boolean) => post('set-nav-visible', { visible })

/* --------------------------------- uploads --------------------------------- */

/** Never throws on a rejected picture — the editor gets a sentence, not a crash. */
export const uploadImage = (file: File) =>
  request<{ ok: boolean; src?: string; error?: string }>(
    `upload?filename=${encodeURIComponent(file.name)}`,
    { method: 'POST', body: file },
  )
