import { describe, expect, it } from 'vitest'
import {
  ROLES,
  ROLE_DESCRIPTIONS,
  can,
  canApprove,
  capabilitiesOf,
  landingFor,
  publishesDirectly,
  saveOutcomeSentence,
  visibleScreens,
  type Actor,
  type Capability,
  type Role,
} from './roles'

const actor = (roles: Role[]): Actor => ({ id: 'u1', username: 'u1', name: 'One', roles })

describe('the capability matrix — every role × every capability', () => {
  const EXPECTED: Record<Role, Capability[]> = {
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
    manager: ['manage_users', 'view_queue', 'view_activity'],
  }
  const ALL: Capability[] = [
    'view_content',
    'edit_content',
    'upload_media',
    'review',
    'view_queue',
    'manage_users',
    'view_activity',
  ]

  for (const role of ROLES) {
    it(`${role}`, () => {
      for (const cap of ALL) {
        expect(can(actor([role]), cap), `${role} → ${cap}`).toBe(EXPECTED[role].includes(cap))
      }
    })
  }

  it('a Manager has no view_content by definition, not by oversight', () => {
    expect(can(actor(['manager']), 'view_content')).toBe(false)
    // …but does read the queue and the log: who wrote what, and what happened
    expect(can(actor(['manager']), 'view_queue')).toBe(true)
    expect(can(actor(['manager']), 'view_activity')).toBe(true)
    // and still decides nothing
    expect(can(actor(['manager']), 'review')).toBe(false)
    expect(can(actor(['manager']), 'edit_content')).toBe(false)
  })

  it('a Viewer has no save button, no upload and no approval', () => {
    expect(can(actor(['viewer']), 'view_content')).toBe(true)
    for (const cap of ['edit_content', 'upload_media', 'review', 'manage_users'] as Capability[]) {
      expect(can(actor(['viewer']), cap), cap).toBe(false)
    }
  })

  it('an Authorizer reads every page and changes none of them', () => {
    expect(can(actor(['authorizer']), 'view_content')).toBe(true)
    expect(can(actor(['authorizer']), 'review')).toBe(true)
    expect(can(actor(['authorizer']), 'edit_content')).toBe(false)
  })

  it('roles are a SET: authorizer + editor holds both sides', () => {
    const both = capabilitiesOf(['authorizer', 'editor'])
    expect(both).toContain('review')
    expect(both).toContain('edit_content')
  })
})

describe('canApprove — the both-roles case', () => {
  const change = { authorId: 'u1' }

  it('approving your own work is refused for an authorizer-editor', () => {
    expect(canApprove(actor(['authorizer', 'editor']), change)).toBe(false)
  })

  it('…and allowed for a Super User', () => {
    expect(canApprove(actor(['super_admin']), change)).toBe(true)
  })

  it('someone else’s work approves fine with review', () => {
    expect(canApprove(actor(['authorizer']), { authorId: 'someone-else' })).toBe(true)
  })

  it('review capability is required at all', () => {
    expect(canApprove(actor(['editor']), { authorId: 'someone-else' })).toBe(false)
  })
})

describe('a Super User edits and approves at the same time', () => {
  it('their own changes go on the site immediately', () => {
    expect(publishesDirectly(actor(['super_admin']))).toBe(true)
  })

  it('nobody else publishes directly — not even an authorizer who can also edit', () => {
    for (const roles of [['editor'], ['authorizer'], ['viewer'], ['manager'], ['authorizer', 'editor']]) {
      expect(publishesDirectly(actor(roles as Role[])), roles.join('+')).toBe(false)
    }
    expect(publishesDirectly(null)).toBe(false)
  })
})

describe('every role describes itself to the person holding it', () => {
  for (const role of ROLES) {
    it(`${role}`, () => {
      const description = ROLE_DESCRIPTIONS[role]
      // a sentence an account holder can read, not a capability list
      expect(description.length).toBeGreaterThan(40)
      expect(description.trim().endsWith('.')).toBe(true)
    })
  }
})

describe('landingFor', () => {
  it('null for an account with no roles — a page, not a redirect loop', () => {
    expect(landingFor(actor([]))).toBeNull()
  })

  it('a Manager lands away from content — opening a page is not theirs to do', () => {
    expect(landingFor(actor(['manager']))).toBe('/admin/review')
  })
})

describe('the chrome offer rule', () => {
  it('viewers get controls left OUT, not drawn dead', () => {
    const offered = visibleScreens(actor(['viewer'])).map((s) => s.href)
    expect(offered).toContain('/admin')
    expect(offered).not.toContain('/admin/people')
    expect(offered).not.toContain('/admin/review')
    expect(offered).toContain('/admin/profile')
  })
})

describe('what happens when I save', () => {
  it('is a different sentence per role, and none for a viewer', () => {
    // a viewer has no save button, so there is no outcome to describe
    expect(saveOutcomeSentence(actor(['viewer']))).toBeNull()
    expect(saveOutcomeSentence(actor(['editor']))).toMatch(/Review/)
    expect(saveOutcomeSentence(actor(['super_admin']))).toMatch(/immediately/i)
    // an authorizer who also edits still waits for somebody else
    expect(saveOutcomeSentence(actor(['authorizer', 'editor']))).toMatch(/another reviewer/i)
  })
})
