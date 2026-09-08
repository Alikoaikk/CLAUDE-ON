/**
 * The CMS's two Vite plugins.
 *
 * `cmsContent` — the public site's read path. The store writes `content/**` on
 * disk; the built site is static, so content is baked into the bundle through
 * the virtual module `virtual:claude-on-content`. It emits **published pages
 * and visible sections only**: a draft page or a hidden section must never
 * ship in the public JavaScript. In dev the module is rebuilt whenever a
 * content file changes, so a save is on the page in front of you within a
 * second.
 *
 * `cmsApi` — the write path, served while `npm run dev` runs. It stands in
 * for the spec's server actions, and it is the CHOKE POINT (spec §9.7): every
 * route re-asks, in this order, (1) may this person do this at all?
 * (`requireActor(capability)`) and (2) does it go live, or into the queue?
 * (`applyOrStage`). `apply` is only ever called on the direct path, so an
 * action cannot write live content by accident — and this is also the single
 * place every content edit reaches the audit log, so a new action cannot
 * forget.
 *
 * Modules are loaded through Vite's SSR pipeline (`ssrLoadModule`) so the
 * store, validators, queue and schemas are the *same* TypeScript the browser
 * runs — there is no second implementation to keep in step.
 */

import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'

/* ------------------------------ the read path ------------------------------ */

const VIRTUAL_ID = 'virtual:claude-on-content'
const RESOLVED_ID = `\0${VIRTUAL_ID}`

const CONTENT_DIR = path.join(process.cwd(), 'content')

/**
 * The marker on the reload a content save sends.
 *
 * Vite's client reloads on `full-reload` unless the payload names an `.html`
 * page the browser is not on — so a listener that appends `.html` to THIS path
 * declines this one reload and nothing else. The editor does exactly that
 * (`src/cms/ui/AdminLayout.tsx`); it reads content over `/api/cms/*` and has
 * nothing to gain from a reload, and everything to lose. Keep the two in step.
 *
 * Vite sends a SECOND, bare `full-reload` of its own for the same write — a
 * watched file that is in no module graph is a page reload as far as it is
 * concerned — and no plugin hook talks it out of one (returning `[]` from
 * `hotUpdate` is still "nothing to update", which is still a reload). The
 * editor declines that one too, by the only thing that identifies it: a
 * full-reload naming neither a path nor the file that triggered it.
 */
const CONTENT_RELOAD_PATH = '/__cms-content__'

/** Read a shared block row; `null` when missing, unreadable — or hidden, so a
 *  switched-off block doesn't leak into the bundle either. */
async function readShared(name) {
  try {
    const row = JSON.parse(await fsp.readFile(path.join(CONTENT_DIR, 'shared', `${name}.json`), 'utf8'))
    return row?.visible ? row : null
  } catch {
    return null
  }
}

/**
 * The page-level property keys, mirrored from `PageProperties` in
 * `src/shared/content.ts`. Listed rather than spread wholesale so a field added
 * to a page file for some private purpose cannot leak into the public bundle by
 * accident — the same allow-list discipline the rest of this function follows.
 */
const PAGE_PROPERTY_KEYS = [
  'reveal',
  'layout',
  'parent',
  'icon',
  'progressId',
  'showToc',
  'metaTitle',
  'socialImage',
  'inNav',
  'navLabel',
  'navOrder',
]

const copyProperties = (page) =>
  Object.fromEntries(
    PAGE_PROPERTY_KEYS.filter((k) => page[k] !== undefined).map((k) => [k, page[k]]),
  )

/** Everything the public site is allowed to see, and nothing more. */
async function readPublicContent() {
  const pages = []
  let files = []
  try {
    files = await fsp.readdir(path.join(CONTENT_DIR, 'pages'))
  } catch {
    /* no content directory: the site renders empty rather than failing */
  }

  for (const file of files.sort()) {
    if (!file.endsWith('.json')) continue
    try {
      const page = JSON.parse(await fsp.readFile(path.join(CONTENT_DIR, 'pages', file), 'utf8'))
      if (!page?.published) continue // drafts never reach the bundle
      pages.push({
        slug: page.slug,
        title: page.title,
        description: page.description ?? '',
        published: true,
        // Page properties travel as stored and are validated on the far side by
        // parsePageProperties, exactly like section content: this plugin's job
        // is to decide what the public may SEE, not what is well-formed.
        ...copyProperties(page),
        sections: (page.sections ?? []).filter((s) => s?.visible), // nor do hidden sections
      })
    } catch {
      /* one unreadable file drops one page, never the build */
    }
  }

  return { pages, nav: await readShared('nav'), footer: await readShared('footer') }
}

function cmsContent() {
  return {
    name: 'claude-on-cms-content',

    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID
    },

    async load(id) {
      if (id !== RESOLVED_ID) return
      return `export default ${JSON.stringify(await readPublicContent())}\n`
    },

    configureServer(server) {
      // A save rewrites a file under content/ — rebuild the virtual module and
      // reload open pages so the site in the next tab shows the saved words.
      // The queue, the audit log and the accounts are NOT page content: their
      // churn must not reload the editor screen someone is typing into.
      //
      // Neither must a page's own: a reload reaches EVERY open client, and the
      // client that just saved is usually the editor screen doing the saving —
      // which lost the half-typed field beside it, the “Added” confirmation and
      // the count of what had landed. The reload is marked with a path so the
      // editor can decline it (`CONTENT_RELOAD_PATH` in AdminLayout); the site,
      // which listens for nothing, reloads exactly as it did before.
      server.watcher.add(CONTENT_DIR)
      const onChange = (file) => {
        const resolved = path.resolve(file)
        if (!resolved.startsWith(CONTENT_DIR + path.sep)) return
        const inside = resolved.slice(CONTENT_DIR.length + 1)
        if (!inside.startsWith('pages') && !inside.startsWith('shared')) return
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID)
        if (mod) server.moduleGraph.invalidateModule(mod)
        server.ws.send({ type: 'full-reload', path: CONTENT_RELOAD_PATH })
      }
      server.watcher.on('change', onChange)
      server.watcher.on('add', onChange)
      server.watcher.on('unlink', onChange)
    },
  }
}

/* ------------------------------ the write path ------------------------------ */

/**
 * Read a variable out of a git-ignored .env.local, the same way
 * `scripts/sync-notion.mjs` reads NOTION_TOKEN — no new dependency.
 */
function readEnvLocal(name) {
  if (process.env[name]) return process.env[name]
  try {
    const env = fs.readFileSync(path.join(process.cwd(), '.env.local'), 'utf8')
    return env.match(new RegExp(`^${name}\\s*=\\s*["']?([^"'\\n]+)`, 'm'))?.[1]?.trim()
  } catch {
    return undefined
  }
}

/** Bodies are small JSON documents; an upload is the only large one. */
const MAX_BODY = 24 * 1024 * 1024

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error('That request was too large.'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function send(res, status, body, headers = {}) {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json',
    'cache-control': 'no-store',
    ...headers,
  })
  res.end(payload)
}

function cmsApi() {
  return {
    name: 'claude-on-cms-api',
    apply: 'serve',

    configureServer(server) {
      // ADMIN_PASSWORD is server-side only: it must never become a VITE_
      // variable, or it would be bundled into the client.
      for (const name of ['ADMIN_PASSWORD', 'ADMIN_USERNAME']) {
        const value = readEnvLocal(name)
        if (value) process.env[name] = value
      }
      if (!process.env.ADMIN_PASSWORD) {
        server.config.logger.warn(
          '[cms] ADMIN_PASSWORD is not set — the editor at /admin is switched off. ' +
            'Add it to .env.local and restart to turn it on.',
        )
      }

      const load = (p) => server.ssrLoadModule(p)

      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/cms/')) return next()

        const url = new URL(req.url, 'http://localhost')
        const route = url.pathname.replace('/api/cms/', '')

        try {
          const [auth, roles, users, store, pending, activity, media, destinations, fields, cms] =
            await Promise.all([
              load('/src/cms/auth.ts'),
              load('/src/cms/roles.ts'),
              load('/src/cms/users.ts'),
              load('/src/cms/store.ts'),
              load('/src/cms/pending.ts'),
              load('/src/cms/activity.ts'),
              load('/src/cms/media.ts'),
              load('/src/cms/destinations.ts'),
              load('/src/cms/fields.ts'),
              load('/src/cms/content.ts'),
            ])

          const actor = await auth.currentActor(req.headers.cookie)
          const ok = (data = {}) => send(res, 200, { ok: true, ...data })
          const refuse = (status, error) => send(res, status, { error })

          const sessionUser = (a) =>
            a && {
              id: a.id,
              username: a.username,
              name: a.name,
              roles: a.roles,
              capabilities: roles.capabilitiesOf(a.roles),
            }

          /* ---------------------------- session ---------------------------- */

          if (route === 'session' && req.method === 'GET') {
            return send(res, 200, { enabled: auth.adminEnabled(), user: sessionUser(actor) })
          }

          if (route === 'sign-in' && req.method === 'POST') {
            if (!auth.adminEnabled()) {
              // A missing password is never a way in.
              return send(res, 200, {
                ok: false,
                error:
                  'The editor is switched off. Set ADMIN_PASSWORD in .env.local and restart the dev server.',
              })
            }
            const { username = '', password = '' } = JSON.parse(
              (await readBody(req)).toString() || '{}',
            )
            const result = await auth.signIn(username, password)
            if (!result.actor) {
              // the username tried, never the password
              await activity.record({
                kind: 'session',
                action: 'sign_in_failed',
                actorId: '-',
                actorName: String(username).slice(0, 60) || '(blank)',
              })
              return send(res, 200, { ok: false, error: result.error })
            }
            await activity.record({
              kind: 'session',
              action: 'signed_in',
              actorId: result.actor.id,
              actorName: result.actor.name,
            })
            return send(
              res,
              200,
              { ok: true, user: sessionUser(result.actor) },
              { 'set-cookie': auth.sessionCookie(await auth.issueSession(result.actor)) },
            )
          }

          if (route === 'sign-out' && req.method === 'POST') {
            if (actor) {
              await activity.record({
                kind: 'session',
                action: 'signed_out',
                actorId: actor.id,
                actorName: actor.name,
              })
            }
            return send(res, 200, { ok: true }, { 'set-cookie': auth.clearedCookie() })
          }

          /* ------------------------- everything else ------------------------- */

          if (!actor) return refuse(401, 'Please sign in again.')

          /** (1) May this person do this at all? Re-asked here because an HTTP
           *  endpoint is public — a hidden button proves nothing. */
          const require = (capability) => {
            if (!roles.can(actor, capability)) {
              refuse(403, 'Your account can’t do that.')
              return false
            }
            return true
          }

          const body =
            req.method === 'POST' && route !== 'upload'
              ? JSON.parse((await readBody(req)).toString() || '{}')
              : {}

          /** Drafts are private to their author: strip other people's working
           *  values, keep the facts that explain the lock. */
          const publicChange = (change) => {
            if (!change) return null
            const mineOrSuper = change.authorId === actor.id || roles.isSuper(actor)
            const readable = change.status !== 'draft' && roles.can(actor, 'view_queue')
            if (mineOrSuper || readable) return change
            const { before: _b, after: _a, ...facts } = change
            return { ...facts, before: null, after: null, private: true }
          }

          /** (2) Does it go live, or into the queue? One helper, so `apply` is
           *  only ever called on the direct path — and the one place content
           *  edits reach the audit log. */
          async function applyOrStage({ target, label, isPublic, liveValue, after, apply }) {
            const existing = await pending.getChange(target)
            const lock = pending.lockState(existing, actor)
            if (existing && lock.locked) {
              await activity.record({
                kind: 'content',
                action: 'content_blocked',
                actorId: actor.id,
                actorName: actor.name,
                label,
              })
              return { mode: 'blocked', error: lock.reason }
            }

            // A Super User edits and approves at the same time, so their own
            // saves go on the site immediately rather than queueing behind a
            // reviewer who would only be themselves. The LOCK above still
            // applies: work somebody else has unapproved changes on stays
            // theirs. (roles.ts `publishesDirectly`)
            if (roles.publishesDirectly(actor)) {
              await apply()
              // a draft of their own on this target is now satisfied — and its
              // baseline is stale the moment live moves, so keeping it would
              // guarantee a stale-refusal later
              if (existing) await pending.discardChange(target, actor)
              await activity.record({
                kind: 'content',
                action: 'content_live',
                actorId: actor.id,
                actorName: actor.name,
                label,
              })
              return { mode: 'live' }
            }

            // an existing draft keeps collecting this editor's work even if this
            // one edit alone would not be public — one coherent working copy
            if (!isPublic && !existing) {
              await apply()
              await activity.record({
                kind: 'content',
                action: 'content_live',
                actorId: actor.id,
                actorName: actor.name,
                label,
              })
              return { mode: 'live' }
            }
            const staged = await pending.stageChange({ target, label, actor, liveValue, after })
            if (!staged.ok) return { mode: 'blocked', error: staged.error }
            await activity.record({
              kind: 'content',
              action: staged.outcome === 'withdrawn-to-nothing' ? 'content_reverted' : 'content_queued',
              actorId: actor.id,
              actorName: actor.name,
              label,
            })
            return { mode: staged.outcome === 'withdrawn-to-nothing' ? 'reverted' : 'staged' }
          }

          const sectionLabel = (page, section) => {
            const meta = fields.isSectionType(section?.type)
              ? fields.SECTION_FIELDS[section.type]
              : null
            return `${meta?.label ?? section?.type ?? 'a block'} on ${page.title}`
          }

          switch (`${req.method} ${route}`) {
            /* ------------------------------ reads ------------------------------ */

            case 'GET pages': {
              if (!require('view_content')) return
              return ok({ pages: await store.listPages() })
            }
            case 'GET page': {
              if (!require('view_content')) return
              const slug = url.searchParams.get('slug') ?? ''
              const changes = (await pending.changesForPage(slug)).map(publicChange)
              return ok({ page: await store.getStoredPage(slug), changes })
            }
            case 'GET nav':
            case 'GET footer': {
              if (!require('view_content')) return
              const name = route === 'nav' ? 'nav' : 'footer'
              const block = name === 'nav' ? await store.getStoredNav() : await store.getStoredFooter()
              const change = publicChange(await pending.getChange({ kind: 'shared', name }))
              return ok({ block, change })
            }
            case 'GET images': {
              if (!require('view_content')) return
              return ok({ images: await media.listImages() })
            }
            case 'GET destinations': {
              if (!require('view_content')) return
              return ok({ destinations: await destinations.listDestinations() })
            }

            /* -------------------------- page lifecycle -------------------------- */

            case 'POST create-page': {
              if (!require('edit_content')) return
              // born unpublished and empty: changes nothing public, always direct
              await store.createPage(body.slug, body.title, body.description ?? '')
              await activity.record({
                kind: 'content',
                action: 'page_created',
                actorId: actor.id,
                actorName: actor.name,
                label: `/${body.slug}`,
              })
              return ok({ slug: body.slug })
            }

            case 'POST save-page-meta': {
              if (!require('edit_content')) return
              const page = await store.getStoredPage(body.slug)
              if (!page) return refuse(404, 'No such page.')
              const live = pending.pageMetaValue(page)
              // Properties arrive raw and are validated by the store, which is
              // also what defaults them away. Missing keys mean "unchanged", so
              // the page's current values are the base — a form that posts only
              // the field it touched must not clear the other ten.
              const after = {
                title: String(body.title ?? page.title),
                description: String(body.description ?? page.description ?? ''),
                published: Boolean(body.published ?? page.published),
                ...cms.parsePageProperties(
                  { ...page, ...(body.properties ?? {}) },
                  page.slug,
                ),
              }
              const result = await applyOrStage({
                target: { kind: 'page', slug: page.slug },
                label: `Page settings — ${page.title}`,
                isPublic: pending.pageChangeIsPublic(page.published, after.published),
                liveValue: live,
                after,
                apply: async () => {
                  const { title, description, published, ...properties } = after
                  await store.updatePageMeta(page.slug, title, description, properties)
                  await store.setPagePublished(page.slug, published)
                },
              })
              if (result.mode === 'blocked') return refuse(409, result.error)
              return ok({ mode: result.mode })
            }

            case 'POST delete-page': {
              if (!require('edit_content')) return
              const page = await store.getStoredPage(body.slug)
              if (!page) return refuse(404, 'No such page.')
              if (page.published) {
                return refuse(
                  409,
                  'This page is on the site. Take it off the site first — that change goes through Review — then delete it.',
                )
              }
              await store.deletePage(body.slug)
              await activity.record({
                kind: 'content',
                action: 'page_deleted',
                actorId: actor.id,
                actorName: actor.name,
                label: `/${body.slug}`,
              })
              return ok()
            }

            /* ----------------------------- sections ----------------------------- */

            case 'POST add-section': {
              if (!require('edit_content')) return
              // a new block is born hidden: it changes nothing public, so
              // adding never needs approval
              const id = await store.addSection(body.slug, body.type)
              await activity.record({
                kind: 'content',
                action: 'section_added',
                actorId: actor.id,
                actorName: actor.name,
                label: `${body.type} on /${body.slug}`,
              })
              return ok({ id })
            }

            case 'POST save-section': {
              if (!require('edit_content')) return
              const page = await store.getStoredPage(body.slug)
              if (!page) return refuse(404, 'No such page.')
              const live = page.sections.find((s) => s.id === body.id)
              if (!live) return refuse(404, 'That block isn’t on this page any more.')
              const liveRow = pending.rowValue(live)
              const after = {
                id: live.id,
                type: live.type,
                content: body.row?.content ?? live.content,
                visible: Boolean(body.row?.visible),
                ...(typeof body.row?.background === 'string' && body.row.background !== ''
                  ? { background: body.row.background }
                  : {}),
                ...(body.row?.reveal === false ? { reveal: false } : {}),
              }
              const result = await applyOrStage({
                target: { kind: 'section', slug: page.slug, sectionId: live.id },
                label: sectionLabel(page, live),
                isPublic: pending.sectionChangeIsPublic(page.published, liveRow, after),
                liveValue: liveRow,
                after,
                apply: () =>
                  store.updateSectionRow(page.slug, live.id, {
                    content: after.content,
                    visible: after.visible,
                    background: after.background,
                    reveal: after.reveal,
                  }),
              })
              if (result.mode === 'blocked') return refuse(409, result.error)
              return ok({ mode: result.mode })
            }

            case 'POST delete-section': {
              if (!require('edit_content')) return
              const page = await store.getStoredPage(body.slug)
              if (!page) return refuse(404, 'No such page.')
              const live = page.sections.find((s) => s.id === body.id)
              if (!live) return refuse(404, 'That block is already gone.')
              const liveRow = pending.rowValue(live)
              const result = await applyOrStage({
                target: { kind: 'section', slug: page.slug, sectionId: live.id },
                label: `Delete ${sectionLabel(page, live)}`,
                isPublic: pending.sectionChangeIsPublic(page.published, liveRow, null),
                liveValue: liveRow,
                after: null,
                apply: () => store.deleteSection(page.slug, live.id),
              })
              if (result.mode === 'blocked') return refuse(409, result.error)
              return ok({ mode: result.mode })
            }

            case 'POST move-section': {
              if (!require('edit_content')) return
              const page = await store.getStoredPage(body.slug)
              if (!page) return refuse(404, 'No such page.')
              const liveOrder = pending.orderValue(page)
              const target = { kind: 'order', slug: page.slug }
              // the editor's second move builds on their first, not on live
              const existing = await pending.getChange(target)
              const working =
                existing && existing.authorId === actor.id && Array.isArray(existing.after)
                  ? existing.after.slice()
                  : liveOrder.slice()
              const i = working.indexOf(body.id)
              if (i === -1) return refuse(404, 'That block isn’t on this page any more.')
              const j = body.direction === 'up' ? i - 1 : i + 1
              if (j < 0 || j >= working.length) return ok({ mode: 'live' }) // nothing to do
              ;[working[i], working[j]] = [working[j], working[i]]
              const result = await applyOrStage({
                target,
                label: `Running order of ${page.title}`,
                isPublic: pending.orderChangeIsPublic(page, working),
                liveValue: liveOrder,
                after: working,
                apply: () => store.reorderSections(page.slug, working),
              })
              if (result.mode === 'blocked') return refuse(409, result.error)
              return ok({ mode: result.mode })
            }

            /* --------------------------- shared blocks --------------------------- */

            case 'POST save-nav':
            case 'POST save-footer':
            case 'POST set-nav-visible':
            case 'POST set-footer-visible': {
              if (!require('edit_content')) return
              const name = route.includes('nav') ? 'nav' : 'footer'
              const row =
                name === 'nav' ? await store.getStoredNav() : await store.getStoredFooter()
              const liveValue = row ? { visible: Boolean(row.visible), content: row.content } : null
              const after = route.startsWith('POST save')
                ? { visible: row ? Boolean(row.visible) : true, content: body.content }
                : { visible: Boolean(body.visible), content: row?.content ?? {} }
              const result = await applyOrStage({
                target: { kind: 'shared', name },
                label: name === 'nav' ? 'The site menu' : 'The site footer',
                isPublic: pending.sharedChangeIsPublic(Boolean(row?.visible), after.visible),
                liveValue,
                after,
                apply: async () => {
                  if (name === 'nav') {
                    await store.updateNav(after.content)
                    await store.setNavVisible(after.visible)
                  } else {
                    await store.updateFooter(after.content)
                    await store.setFooterVisible(after.visible)
                  }
                },
              })
              if (result.mode === 'blocked') return refuse(409, result.error)
              return ok({ mode: result.mode })
            }

            /* ------------------------------ the queue ------------------------------ */

            case 'GET queue': {
              if (!require('view_queue')) return
              const changes = (await pending.listChanges())
                .filter(
                  (c) =>
                    c.status === 'submitted' ||
                    c.authorId === actor.id ||
                    roles.isSuper(actor),
                )
                .map(publicChange)
              return ok({ changes, counts: await pending.queueCounts(actor) })
            }

            case 'GET my-queue': {
              // every signed-in account may see its own numbers (badges)
              return ok({ counts: await pending.queueCounts(actor) })
            }

            case 'POST submit-change': {
              if (!require('edit_content')) return
              const result = await pending.submitChange(body.target, actor)
              if (!result.ok) return refuse(409, result.error)
              await activity.record({
                kind: 'review',
                action: 'change_submitted',
                actorId: actor.id,
                actorName: actor.name,
                label: result.change.label,
              })
              return ok()
            }

            case 'POST withdraw-change': {
              if (!require('edit_content')) return
              const result = await pending.withdrawChange(body.target, actor)
              if (!result.ok) return refuse(409, result.error)
              await activity.record({
                kind: 'review',
                action: 'change_withdrawn',
                actorId: actor.id,
                actorName: actor.name,
                label: result.change.label,
              })
              return ok()
            }

            case 'POST approve-change': {
              if (!require('review')) return
              const result = await pending.approveChange(body.target, actor)
              if (!result.ok) return send(res, 409, { error: result.error, code: result.code })
              await activity.record({
                kind: 'review',
                action: 'change_approved',
                actorId: actor.id,
                actorName: actor.name,
                label: result.change.label,
                detail: `by ${result.change.authorName}`,
              })
              return ok()
            }

            case 'POST reject-change': {
              if (!require('review')) return
              const result = await pending.rejectChange(body.target, actor, String(body.reason ?? ''))
              if (!result.ok) return refuse(409, result.error)
              await activity.record({
                kind: 'review',
                action: 'change_rejected',
                actorId: actor.id,
                actorName: actor.name,
                label: result.change.label,
                detail: `by ${result.change.authorName}`,
              })
              return ok()
            }

            case 'POST discard-change': {
              const result = await pending.discardChange(body.target, actor)
              if (!result.ok) return refuse(409, result.error)
              await activity.record({
                kind: 'review',
                action: 'change_discarded',
                actorId: actor.id,
                actorName: actor.name,
                label: result.change.label,
              })
              return ok()
            }

            /* ------------------------------- people ------------------------------- */

            case 'GET people': {
              if (!require('manage_users')) return
              const list = await users.listUsers()
              return ok({
                people: list.map(users.summarize),
                owner: { username: users.ownerUsername() },
              })
            }

            case 'POST person-add': {
              if (!require('manage_users')) return
              const user = await users.addUser({
                username: String(body.username ?? ''),
                name: String(body.name ?? ''),
                password: String(body.password ?? ''),
                roles: body.roles,
              })
              await activity.record({
                kind: 'people',
                action: 'user_added',
                actorId: actor.id,
                actorName: actor.name,
                label: user.username,
              })
              return ok({ person: users.summarize(user) })
            }

            case 'POST person-roles': {
              if (!require('manage_users')) return
              const user = await users.setRoles(String(body.id ?? ''), body.roles)
              await activity.record({
                kind: 'people',
                action: 'user_roles_changed',
                actorId: actor.id,
                actorName: actor.name,
                label: user.username,
                detail: user.roles.join(', '),
              })
              return ok({ person: users.summarize(user) })
            }

            case 'POST person-active': {
              if (!require('manage_users')) return
              if (body.id === actor.id) {
                return refuse(409, 'You can’t switch off your own account.')
              }
              const user = await users.setActive(String(body.id ?? ''), Boolean(body.active))
              await activity.record({
                kind: 'people',
                action: body.active ? 'user_reactivated' : 'user_deactivated',
                actorId: actor.id,
                actorName: actor.name,
                label: user.username,
              })
              return ok({ person: users.summarize(user) })
            }

            case 'POST person-password': {
              if (!require('manage_users')) return
              const user = await users.setPassword(String(body.id ?? ''), String(body.password ?? ''))
              await activity.record({
                kind: 'people',
                action: 'user_password_reset',
                actorId: actor.id,
                actorName: actor.name,
                label: user.username,
              })
              return ok()
            }

            case 'POST change-password': {
              // your own account; no capability — nothing on it touches anyone else
              if (actor.id === users.OWNER_ID) {
                return refuse(
                  409,
                  'The owner password lives in .env.local (ADMIN_PASSWORD) — change it there and restart.',
                )
              }
              const me = await users.getUser(actor.id)
              if (!me) return refuse(404, 'No such account.')
              const okPassword = await users.verifyPassword(String(body.current ?? ''), me.hash)
              if (!okPassword) return refuse(409, 'That current password is not right.')
              await users.setPassword(actor.id, String(body.next ?? ''))
              await activity.record({
                kind: 'people',
                action: 'user_password_reset',
                actorId: actor.id,
                actorName: actor.name,
                label: actor.username,
                detail: 'own password',
              })
              // the old cookie was signed over the old hash — every OTHER
              // session just died; re-issue this one so the person typing
              // isn't dropped mid-screen
              return send(
                res,
                200,
                { ok: true },
                { 'set-cookie': auth.sessionCookie(await auth.issueSession(actor)) },
              )
            }

            /* ------------------------------ activity ------------------------------ */

            case 'GET activity': {
              if (!require('view_activity')) return
              const kinds = (url.searchParams.get('kinds') ?? '')
                .split(',')
                .filter((k) => ['content', 'review', 'people', 'session'].includes(k))
              const beforeDay = url.searchParams.get('before') ?? undefined
              const result = await activity.readRecent({
                limit: 60,
                kinds: kinds.length ? kinds : undefined,
                beforeDay,
              })
              return ok(result)
            }

            /* ------------------------------- uploads ------------------------------- */

            /* uploads return a value rather than redirecting: the picker sits
               inside a form holding unsaved edits, so navigating would throw
               them away. It never throws — a 40 MB photo gets a sentence. */
            case 'POST upload': {
              if (!require('upload_media')) return
              const filename = url.searchParams.get('filename') ?? 'image'
              try {
                const src = await media.saveUpload(filename, await readBody(req))
                await activity.record({
                  kind: 'content',
                  action: 'media_uploaded',
                  actorId: actor.id,
                  actorName: actor.name,
                  label: src,
                })
                return ok({ src })
              } catch (err) {
                return send(res, 200, { ok: false, error: err.message })
              }
            }

            default:
              return send(res, 404, { error: `No CMS route “${route}”.` })
          }
        } catch (err) {
          server.config.logger.error(`[cms] ${route}: ${err.stack ?? err.message}`)
          return send(res, 400, { error: err.message ?? 'Something went wrong.' })
        }
      })
    },
  }
}

/** Both halves, in the order Vite should run them. */
export function cmsPlugins() {
  return [cmsContent(), cmsApi()]
}
