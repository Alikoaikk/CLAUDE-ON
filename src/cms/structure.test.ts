import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { PARSERS, parseSection, parseShared } from './content'
import { SECTION_FIELDS, type Field } from './fields'
import { checkSlug } from './slug'
import { PAGE_PROPERTY_KEYS } from '@shared/content'
import type { SectionType, StoredPage, StoredShared } from '@shared/content'

/**
 * The tests that stop the architecture rotting. The compiler already enforces
 * the four total Records — these re-state the same guarantees in the editor's
 * language, and add the ones the compiler cannot see: that the registry file
 * really lists every type, that no form has two fields writing the same key,
 * and that **every section stored in the real content files still validates**,
 * so nothing on the live site is being silently dropped. (design.md §13)
 */

const TYPES = Object.keys(SECTION_FIELDS) as SectionType[]
const ROOT = process.cwd()

describe('one type, one component, one validator, one field schema', () => {
  it('every section type has a validator', () => {
    expect(Object.keys(PARSERS).sort()).toEqual(TYPES.slice().sort())
  })

  it('every section type has a registry entry', async () => {
    const source = await readFile(path.join(ROOT, 'src/shared/registry.ts'), 'utf8')
    const entries = [...source.matchAll(/^\s{2}(\w+):\s*\{\s*Component:/gm)].map(([, t]) => t)
    expect(entries.sort()).toEqual(TYPES.slice().sort())
  })

  it('every component file the registry names exists', async () => {
    const source = await readFile(path.join(ROOT, 'src/shared/registry.ts'), 'utf8')
    const specs = [...source.matchAll(/import\s+\w+\s+from\s+'(@web\/[^']+)'/g)].map(([, s]) => s)
    expect(specs.length).toBeGreaterThan(0)
    for (const spec of specs) {
      const file = path.join(ROOT, `${spec.replace('@web/', 'src/web/')}.tsx`)
      await expect(readFile(file, 'utf8'), `${spec} has no component file`).resolves.toBeTruthy()
    }
  })
})

describe('every field kind agrees with its starter’s shape', () => {
  /**
   * The trap this guards: `kind: 'image'` binds a bare src STRING, so pointing
   * it at a {src, alt} object saves a string where the validator wants an
   * object — the section silently stops appearing with no compile error
   * anywhere. Generalised: a field's kind must match the value its own
   * starter holds at that path, for every kind.
   */
  const isPlainObject = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v)

  function assertShape(field: Field, value: unknown, where: string) {
    // starters may omit optional fields — absence is always fine
    if (value === undefined) return
    const at = `${where}.${field.key} (${field.kind})`
    switch (field.kind) {
      case 'text':
      case 'textarea':
      case 'href':
      case 'image':
      case 'video':
        expect(typeof value, at).toBe('string')
        break
      case 'link':
        expect(isPlainObject(value), at).toBe(true)
        break
      case 'toggle':
        expect(typeof value, at).toBe('boolean')
        break
      case 'number':
        expect(typeof value, at).toBe('number')
        break
      case 'select': {
        expect(typeof value, at).toBe('string')
        expect(
          field.options.some((o) => o.value === value),
          `${at} starter "${String(value)}" is not one of its own options`,
        ).toBe(true)
        break
      }
      case 'strings':
        expect(Array.isArray(value), at).toBe(true)
        for (const item of value as unknown[]) expect(typeof item, at).toBe('string')
        break
      case 'group': {
        expect(isPlainObject(value), at).toBe(true)
        for (const sub of field.fields) {
          assertShape(sub, (value as Record<string, unknown>)[sub.key], at)
        }
        break
      }
      case 'list': {
        expect(Array.isArray(value), at).toBe(true)
        for (const item of value as unknown[]) {
          expect(isPlainObject(item), at).toBe(true)
          for (const sub of field.fields) {
            assertShape(sub, (item as Record<string, unknown>)[sub.key], at)
          }
        }
        break
      }
    }
  }

  for (const type of TYPES) {
    it(`${type}`, () => {
      const starter = SECTION_FIELDS[type].starter as Record<string, unknown>
      for (const field of SECTION_FIELDS[type].fields) {
        assertShape(field, starter[field.key], type)
      }
    })
  }
})

describe('no form writes the same key twice', () => {
  function assertUnique(fields: Field[], where: string) {
    const seen = new Set<string>()
    for (const field of fields) {
      expect(seen.has(field.key), `${where} declares "${field.key}" twice`).toBe(false)
      seen.add(field.key)
      if (field.kind === 'group' || field.kind === 'list') {
        assertUnique(field.fields, `${where}.${field.key}`)
      }
    }
  }

  for (const type of TYPES) {
    it(`${type}`, () => {
      assertUnique(SECTION_FIELDS[type].fields, type)
    })
  }
})

describe('the real content files all validate', () => {
  const pagesDir = path.join(ROOT, 'content/pages')

  it('every stored section on every page survives validation — nothing is silently dropped', async () => {
    const files = (await readdir(pagesDir)).filter((f) => f.endsWith('.json'))
    expect(files.length).toBeGreaterThan(0)

    for (const file of files) {
      const page = JSON.parse(await readFile(path.join(pagesDir, file), 'utf8')) as StoredPage

      // the file is named after its slug, and the slug is a legal address
      expect(`${page.slug}.json`, file).toBe(file)
      if (page.slug !== 'home') {
        expect(checkSlug(page.slug), `${file}: ${page.slug}`).toBeNull()
      }

      // the admin addresses sections by id, so ids must be unique
      const ids = page.sections.map((s) => s.id)
      expect(new Set(ids).size, `${file} has duplicate section ids`).toBe(ids.length)

      for (const section of page.sections) {
        expect(
          parseSection(section),
          `${file} → section "${section.id}" (${section.type}) no longer validates — ` +
            'it would be silently dropped from the live site',
        ).not.toBeNull()
      }
    }
  })

  it('the shared nav and footer both validate', async () => {
    for (const name of ['nav', 'footer']) {
      const row = JSON.parse(
        await readFile(path.join(ROOT, 'content/shared', `${name}.json`), 'utf8'),
      ) as StoredShared
      expect(row.type).toBe(name)
      expect(parseShared(row), `content/shared/${name}.json no longer validates`).not.toBeNull()
    }
  })

  it('every editor screen name is reserved — a page named after one could never be opened', async () => {
    // /admin/<static> routes resolve before /admin/<slug>, so a page named
    // "review" would save fine and never open. Adding a screen means adding
    // its name to RESERVED_SLUGS in the same commit; this reads the real
    // router so a missed one fails here instead of in front of an editor.
    const source = await readFile(path.join(ROOT, 'src/App.tsx'), 'utf8')
    const names = [...source.matchAll(/path="\/admin\/([a-z-]+)"/g)].map(([, name]) => name)
    expect(names.length).toBeGreaterThan(0)
    for (const name of names) {
      expect(checkSlug(name), `“${name}” is an editor screen but not a reserved slug`).not.toBeNull()
    }
  })

  it('no stored page sits on a slug the router already owns', async () => {
    // a page named after a real route looks saved and can never be reached
    const files = (await readdir(pagesDir)).filter((f) => f.endsWith('.json'))
    for (const file of files) {
      const slug = file.replace(/\.json$/, '')
      if (slug === 'home') continue
      expect(checkSlug(slug), `content/pages/${file} is shadowed by a real route`).toBeNull()
    }
  })
})

describe('page properties reach the public bundle', () => {
  /**
   * `scripts/cms-api.mjs` is plain JavaScript — it cannot import the contract's
   * key list, so it keeps its own copy and copies exactly those keys into the
   * bundle. A property added to `PageProperties` and forgotten there would work
   * perfectly in the editor and simply never appear on the deployed site, which
   * is the kind of bug that takes a day to find.
   */
  it('the bundle emitter copies every page property the contract declares', async () => {
    const source = await readFile(path.join(ROOT, 'scripts/cms-api.mjs'), 'utf8')
    const block = source.match(/const PAGE_PROPERTY_KEYS = \[([\s\S]*?)\]/)
    expect(block, 'cms-api.mjs no longer declares PAGE_PROPERTY_KEYS').not.toBeNull()
    const emitted = [...block![1].matchAll(/'([^']+)'/g)].map(([, k]) => k)
    expect(emitted.slice().sort()).toEqual(PAGE_PROPERTY_KEYS.slice().sort())
  })
})
