/**
 * The CMS write path, served while `npm run dev` runs.
 *
 * A static SPA has no server, and the store needs a filesystem — so this Vite
 * plugin is where the four operations actually happen. It stands in for the
 * server actions the design describes: **every route re-checks the session
 * itself**, because an HTTP endpoint is public and the fact that the only
 * button pointing at it sits behind a guarded screen proves nothing about who
 * can call it. (design.md §12)
 *
 * Modules are loaded through Vite's SSR pipeline (`ssrLoadModule`) so the store,
 * validators and field schemas are the *same* TypeScript the browser runs —
 * there is no second implementation to keep in step.
 */

import fs from 'node:fs'
import path from 'node:path'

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
const MAX_BODY = 12 * 1024 * 1024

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

export function cmsApi() {
  return {
    name: 'claude-on-cms-api',
    apply: 'serve',

    configureServer(server) {
      // ADMIN_PASSWORD is server-side only: it must never become a VITE_
      // variable, or it would be bundled into the client.
      const password = readEnvLocal('ADMIN_PASSWORD')
      if (password) process.env.ADMIN_PASSWORD = password
      else {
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
          const auth = await load('/src/cms/auth.ts')
          const signedIn = auth.sessionValid(auth.readCookie(req.headers.cookie, auth.COOKIE_NAME))

          /* ---------------------------- session ---------------------------- */

          if (route === 'session' && req.method === 'GET') {
            return send(res, 200, { signedIn, enabled: auth.adminEnabled() })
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
            const { password = '' } = JSON.parse((await readBody(req)).toString() || '{}')
            if (!auth.passwordMatches(password)) {
              // returns state rather than redirecting: the form shows the error
              return send(res, 200, { ok: false, error: 'That password is not right.' })
            }
            return send(res, 200, { ok: true }, { 'set-cookie': auth.sessionCookie(auth.issueSession()) })
          }

          if (route === 'sign-out' && req.method === 'POST') {
            return send(res, 200, { ok: true }, { 'set-cookie': auth.clearedCookie() })
          }

          /* ------------------------- everything else ------------------------- */

          if (!signedIn) return send(res, 401, { error: 'Please sign in again.' })

          const store = await load('/src/cms/store.ts')
          const media = await load('/src/cms/media.ts')
          const destinations = await load('/src/cms/destinations.ts')

          const body =
            req.method === 'POST' && route !== 'upload'
              ? JSON.parse((await readBody(req)).toString() || '{}')
              : {}

          const ok = (data = {}) => send(res, 200, { ok: true, ...data })

          switch (`${req.method} ${route}`) {
            /* reads */
            case 'GET pages':
              return ok({ pages: await store.listPages() })
            case 'GET page':
              return ok({ page: await store.getStoredPage(url.searchParams.get('slug') ?? '') })
            case 'GET nav':
              return ok({ nav: await store.getStoredNav() })
            case 'GET images':
              return ok({ images: await media.listImages() })
            case 'GET destinations':
              return ok({ destinations: await destinations.listDestinations() })

            /* page lifecycle */
            case 'POST create-page':
              await store.createPage(body.slug, body.title, body.description ?? '')
              return ok({ slug: body.slug })
            case 'POST update-page-meta':
              await store.updatePageMeta(body.slug, body.title, body.description ?? '')
              return ok()
            case 'POST set-published':
              await store.setPagePublished(body.slug, Boolean(body.published))
              return ok()
            case 'POST delete-page':
              await store.deletePage(body.slug)
              return ok()

            /* sections */
            case 'POST add-section':
              return ok({ id: await store.addSection(body.slug, body.type) })
            case 'POST save-section':
              await store.updateSectionContent(body.slug, body.id, body.content)
              return ok()
            case 'POST set-section-visible':
              await store.setSectionVisible(body.slug, body.id, Boolean(body.visible))
              return ok()
            case 'POST move-section':
              await store.moveSection(body.slug, body.id, body.direction)
              return ok()
            case 'POST delete-section':
              await store.deleteSection(body.slug, body.id)
              return ok()

            /* the shared nav */
            case 'POST save-nav':
              await store.updateNav(body.content)
              return ok()
            case 'POST set-nav-visible':
              await store.setNavVisible(Boolean(body.visible))
              return ok()

            /* uploads return a value rather than redirecting: the picker sits
               inside a form holding unsaved edits, so navigating would throw
               them away. It never throws — a 40 MB photo gets a sentence. */
            case 'POST upload': {
              const filename = url.searchParams.get('filename') ?? 'image'
              try {
                const src = await media.saveUpload(filename, await readBody(req))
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
