import { describe, expect, it } from 'vitest'
import {
  ROLES,
  can,
  canApprove,
  capabilitiesOf,
  landingFor,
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
    manager: ['manage_users', 'view_queue'],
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

describe('landingFor', () => {
  it('null for an account with no roles — a page, not a redirect loop', () => {
    expect(landingFor(actor([]))).toBeNull()
  })

  it('a Manager lands away from content', () => {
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
    expect(saveOutcomeSentence(actor(['viewer']))).toBeNull()
    expect(saveOutcomeSentence(actor(['editor']))).toMatch(/Review/)
    expect(saveOutcomeSentence(actor(['super_admin']))).toMatch(/approve your own/i)
  })
})
