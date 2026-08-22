/**
 * The shape `scripts/cms-api.mjs` emits for `virtual:claude-on-content`:
 * published pages (visible sections only) plus the shared blocks, already
 * pruned so drafts never reach the public bundle.
 */
declare module 'virtual:claude-on-content' {
  import type { StoredPage, StoredShared } from '@shared/content'

  const content: {
    pages: StoredPage[]
    nav: StoredShared | null
    footer: StoredShared | null
  }
  export default content
}
