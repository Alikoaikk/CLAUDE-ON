/**
 * Proves the five roles behave as the owner specified, against a running dev
 * server (`make up PORT=5180` with ADMIN_PASSWORD set).
 *
 * This drives the real HTTP API rather than the UI, because the rule being
 * checked is a SERVER rule: a hidden button proves nothing about who can call
 * an endpoint, so every refusal here must come from the route itself.
 *
 *   node scripts/verify-roles.mjs
 *
 * It creates four throwaway accounts, exercises them, and deactivates them
 * again. It never deletes accounts — the audit log keeps their names.
 */

const BASE = process.env.CMS_BASE ?? 'http://localhost:5180'
const OWNER_PASSWORD = process.env.ADMIN_PASSWORD ?? 'letmein'
const PASSWORD = 'a-test-password-1'

const results = []
const ok = (name, pass, extra = '') =>
  results.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`)

/** One signed-in identity: keeps its own cookie, like a separate browser. */
function session() {
  let cookie = ''
  return {
    get cookie() {
      return cookie
    },
    async call(route, { method = 'GET', body } = {}) {
      const res = await fetch(`${BASE}/api/cms/${route}`, {
        method,
        headers: {
          ...(body ? { 'content-type': 'application/json' } : {}),
          ...(cookie ? { cookie } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      })
      const setCookie = res.headers.get('set-cookie')
      if (setCookie) cookie = setCookie.split(';')[0]
      const data = await res.json().catch(() => ({}))
      return { status: res.status, data }
    },
    async signIn(username, password) {
      const { data } = await this.call('sign-in', {
        method: 'POST',
        body: { username, password },
      })
      return data
    },
  }
}

const owner = session()

async function ensurePerson(username, name, roles) {
  const { data } = await owner.call('person-add', {
    method: 'POST',
    body: { username, name, password: PASSWORD, roles },
  })
  if (data.person) return data.person
  // already there from an earlier run: put its roles back and switch it on
  const { data: list } = await owner.call('people')
  const existing = (list.people ?? []).find((p) => p.username === username)
  if (!existing) throw new Error(`could not create or find “${username}”: ${data.error}`)
  await owner.call('person-roles', { method: 'POST', body: { id: existing.id, roles } })
  await owner.call('person-active', { method: 'POST', body: { id: existing.id, active: true } })
  await owner.call('person-password', {
    method: 'POST',
    body: { id: existing.id, password: PASSWORD },
  })
  return existing
}

async function main() {
  /* ---------------------------- the owner ---------------------------- */

  const signedIn = await owner.signIn('owner', OWNER_PASSWORD)
  if (!signedIn.ok) {
    console.error(`Could not sign in as owner: ${signedIn.error ?? 'unknown error'}`)
    console.error('Start the server first:  ADMIN_PASSWORD=letmein make up PORT=5180')
    process.exit(1)
  }
  ok('owner signs in', true)
  ok(
    'owner is a Super User',
    (signedIn.user?.roles ?? []).includes('super_admin'),
    (signedIn.user?.roles ?? []).join(','),
  )

  /* ------------------------- the four accounts ------------------------- */

  const people = {
    authorizer: await ensurePerson('t-authorizer', 'Test Authorizer', ['authorizer']),
    editor: await ensurePerson('t-editor', 'Test Editor', ['editor']),
    viewer: await ensurePerson('t-viewer', 'Test Viewer', ['viewer']),
    manager: await ensurePerson('t-manager', 'Test Manager', ['manager']),
  }
  ok('four accounts exist', Object.values(people).every(Boolean))

  const as = {}
  for (const [role, person] of Object.entries(people)) {
    const s = session()
    const signIn = await s.signIn(person.username, PASSWORD)
    ok(`${role} signs in`, signIn.ok === true, signIn.error ?? '')
    as[role] = s
  }

  /* --------------------------- capabilities --------------------------- */
  // Every one of these is a SERVER refusal: 403 means the route said no.

  const readsPages = async (s) => (await s.call('pages')).status
  const readsQueue = async (s) => (await s.call('queue')).status
  const readsActivity = async (s) => (await s.call('activity')).status
  const readsPeople = async (s) => (await s.call('people')).status

  ok('Editor reads pages', (await readsPages(as.editor)) === 200)
  ok('Authorizer reads every page', (await readsPages(as.authorizer)) === 200)
  ok('Viewer reads every page', (await readsPages(as.viewer)) === 200)
  ok('Manager opens NO page', (await readsPages(as.manager)) === 403)

  ok('Manager reads what is waiting', (await readsQueue(as.manager)) === 200)
  ok('Manager reads the activity log', (await readsActivity(as.manager)) === 200)
  ok('Manager looks after accounts', (await readsPeople(as.manager)) === 200)

  ok('Editor cannot manage accounts', (await readsPeople(as.editor)) === 403)
  ok('Editor cannot read the activity log', (await readsActivity(as.editor)) === 403)
  ok('Authorizer cannot manage accounts', (await readsPeople(as.authorizer)) === 403)
  ok('Viewer cannot read the queue', (await readsQueue(as.viewer)) === 403)

  /* ------------------------- writing and approving ------------------------- */

  const { data: pageList } = await owner.call('pages')
  const home = (pageList.pages ?? []).find((p) => p.slug === 'home' && p.published)
  if (!home) throw new Error('no published “home” page to test against')

  const { data: envelope } = await owner.call('page?slug=home')
  const target = (envelope.page?.sections ?? []).find((s) => s.visible)
  if (!target) throw new Error('home has no visible section to test against')

  const rowOf = (section, content) => ({
    content,
    visible: Boolean(section.visible),
    ...(section.background ? { background: section.background } : {}),
    ...(section.reveal === false ? { reveal: false } : {}),
  })
  const original = target.content

  // A VIEWER changes nothing.
  const viewerSave = await as.viewer.call('save-section', {
    method: 'POST',
    body: { slug: 'home', id: target.id, row: rowOf(target, original) },
  })
  ok('Viewer cannot save', viewerSave.status === 403)

  // An AUTHORIZER reads every page but changes none of them.
  const authorizerSave = await as.authorizer.call('save-section', {
    method: 'POST',
    body: { slug: 'home', id: target.id, row: rowOf(target, original) },
  })
  ok('Authorizer changes nothing', authorizerSave.status === 403)

  // An EDITOR writes, and anything the public would see waits for approval.
  const editorSave = await as.editor.call('save-section', {
    method: 'POST',
    body: {
      slug: 'home',
      id: target.id,
      row: rowOf(target, { ...original, __verify: 'editor draft' }),
    },
  })
  ok(
    'Editor’s public change waits for approval',
    editorSave.status === 200 && editorSave.data.mode === 'staged',
    editorSave.data.mode ?? `status ${editorSave.status}`,
  )

  const changeTarget = { kind: 'section', slug: 'home', sectionId: target.id }
  await as.editor.call('submit-change', { method: 'POST', body: { target: changeTarget } })

  // A MANAGER can read who wrote it, and decides nothing.
  const { data: managerQueue } = await as.manager.call('queue')
  ok(
    'Manager reads who wrote what is waiting',
    (managerQueue.changes ?? []).some((c) => c.authorName === 'Test Editor'),
  )
  const managerApprove = await as.manager.call('approve-change', {
    method: 'POST',
    body: { target: changeTarget },
  })
  ok('Manager decides nothing', managerApprove.status === 403)

  // A VIEWER approves nothing either.
  const viewerApprove = await as.viewer.call('approve-change', {
    method: 'POST',
    body: { target: changeTarget },
  })
  ok('Viewer approves nothing', viewerApprove.status === 403)

  // The AUTHORIZER decides: send it back, then the editor tries again, then approve.
  const sentBack = await as.authorizer.call('reject-change', {
    method: 'POST',
    body: { target: changeTarget, reason: 'Not this wording.' },
  })
  ok('Authorizer sends work back', sentBack.status === 200)

  await as.editor.call('save-section', {
    method: 'POST',
    body: {
      slug: 'home',
      id: target.id,
      row: rowOf(target, { ...original, __verify: 'second attempt' }),
    },
  })
  await as.editor.call('submit-change', { method: 'POST', body: { target: changeTarget } })
  const approved = await as.authorizer.call('approve-change', {
    method: 'POST',
    body: { target: changeTarget },
  })
  ok('Authorizer approves', approved.status === 200, approved.data.error ?? '')

  const { data: afterApproval } = await owner.call('page?slug=home')
  const live = (afterApproval.page?.sections ?? []).find((s) => s.id === target.id)
  ok('the approved words are live', live?.content?.__verify === 'second attempt')

  /* ------------- a Super User edits and approves at the same time ------------- */

  const superSave = await owner.call('save-section', {
    method: 'POST',
    body: {
      slug: 'home',
      id: target.id,
      row: rowOf(target, { ...original, __verify: 'super user, straight on' }),
    },
  })
  ok(
    'Super User’s own change goes on the site immediately',
    superSave.status === 200 && superSave.data.mode === 'live',
    superSave.data.mode ?? `status ${superSave.status}`,
  )

  const { data: afterSuper } = await owner.call('page?slug=home')
  const superLive = (afterSuper.page?.sections ?? []).find((s) => s.id === target.id)
  ok('…and is live without any approval step', superLive?.content?.__verify === 'super user, straight on')
  ok(
    '…leaving nothing waiting behind it',
    !(afterSuper.changes ?? []).some((c) => c.target?.sectionId === target.id),
  )

  /* ------------------------------ the lock ------------------------------ */
  // A Super User publishes directly, but never steals somebody else's work.

  const { data: otherEnvelope } = await owner.call('page?slug=home')
  const second = (otherEnvelope.page?.sections ?? []).find((s) => s.id !== target.id && s.visible)
  if (second) {
    await as.editor.call('save-section', {
      method: 'POST',
      body: {
        slug: 'home',
        id: second.id,
        row: rowOf(second, { ...second.content, __verify: 'editor is working here' }),
      },
    })
    const superOverwrite = await owner.call('save-section', {
      method: 'POST',
      body: { slug: 'home', id: second.id, row: rowOf(second, second.content) },
    })
    ok(
      'a Super User does not steal a locked block',
      superOverwrite.status === 409,
      superOverwrite.data.error ?? `status ${superOverwrite.status}`,
    )
    await owner.call('discard-change', {
      method: 'POST',
      body: { target: { kind: 'section', slug: 'home', sectionId: second.id } },
    })
  }

  /* ------------------------------- tidy up ------------------------------- */

  await owner.call('save-section', {
    method: 'POST',
    body: { slug: 'home', id: target.id, row: rowOf(target, original) },
  })
  for (const person of Object.values(people)) {
    await owner.call('person-active', { method: 'POST', body: { id: person.id, active: false } })
  }
  const stillOn = await as.editor.call('pages')
  ok('a deactivated account stops working on its next request', stillOn.status === 401)

  console.log(`\n${results.join('\n')}`)
  const failed = results.filter((r) => r.startsWith('FAIL'))
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
  process.exit(failed.length ? 1 : 0)
}

main().catch((err) => {
  console.error(`\n${results.join('\n')}`)
  console.error(`\nverification stopped: ${err.message}`)
  process.exit(1)
})
