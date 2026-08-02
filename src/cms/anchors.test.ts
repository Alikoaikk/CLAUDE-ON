import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SECTION_FIELDS } from './fields'
import type { SectionType } from '@shared/content'

/**
 * `fields.ts` imports no component — that is what keeps the editor cheap to
 * load — so `SECTION_FIELDS[type].anchor` is a *mirror* of the `id` its
 * component really sets. This reads the components and fails if the mirror
 * drifts, which is the only thing keeping link destinations honest.
 */

const REGISTRY = path.join(process.cwd(), 'src/shared/registry.ts')
const TYPES = Object.keys(SECTION_FIELDS) as SectionType[]

/** type → component file, read from the registry's own imports. */
async function componentFiles(): Promise<Map<SectionType, string>> {
  const source = await readFile(REGISTRY, 'utf8')

  const imports = new Map<string, string>()
  for (const [, name, spec] of source.matchAll(/import\s+(\w+)\s+from\s+'([^']+)'/g)) {
    imports.set(name, spec)
  }

  const files = new Map<SectionType, string>()
  for (const [, type, component] of source.matchAll(/(\w+):\s*\{\s*Component:\s*(\w+)/g)) {
    const spec = imports.get(component)
    if (!spec) continue
    files.set(
      type as SectionType,
      path.join(process.cwd(), `${spec.replace('@web/', 'src/web/')}.tsx`),
    )
  }
  return files
}

describe('the anchor mirror matches each component’s real id', () => {
  it('covers every section type in the registry', async () => {
    const files = await componentFiles()
    expect([...files.keys()].sort()).toEqual(TYPES.slice().sort())
  })

  for (const type of TYPES) {
    const declared = SECTION_FIELDS[type].anchor

    it(`${type}${declared ? ` → #${declared}` : ' (declares no anchor)'}`, async () => {
      const files = await componentFiles()
      const file = files.get(type)
      expect(file, `no component file found for “${type}”`).toBeDefined()

      const source = await readFile(file!, 'utf8')

      // a literal `id="…"` on an element, ignoring ids computed from content
      const literal = source.match(/\bid="([\w-]+)"/)?.[1]

      if (declared) {
        expect(
          literal,
          `fields.ts says “${type}” answers to #${declared}, but its component sets no literal id`,
        ).toBe(declared)
      } else if (literal) {
        throw new Error(
          `${type}'s component sets id="${literal}" but fields.ts declares no anchor — ` +
            'link fields will not offer it as a destination.',
        )
      }
    })
  }
})
