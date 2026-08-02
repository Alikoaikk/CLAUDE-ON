import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let root: string
let media: typeof import('./media')

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'claude-on-media-'))
  await mkdir(path.join(root, 'uploads'), { recursive: true })
  process.env.CMS_PUBLIC_ROOT = root
  vi.resetModules()
  media = await import('./media')
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('filename sanitization', () => {
  it('strips directories so a name is always a single segment', () => {
    expect(media.safeFileName('../../etc/passwd.png')).toBe('passwd.png')
    expect(media.safeFileName('/absolute/path/hero.jpg')).toBe('hero.jpg')
  })

  it('replaces characters that have no business in a URL', () => {
    expect(media.safeFileName('My Photo (final)!.png')).toBe('my-photo-final.png')
  })

  it('keeps the extension but drops one it does not recognise', () => {
    expect(media.safeFileName('screenshot.PNG')).toBe('screenshot.png')
    expect(media.safeFileName('malware.exe')).toBe('malware')
  })

  it('always returns something, even for a name that sanitizes away', () => {
    expect(media.safeFileName('---.png')).toBe('image.png')
    expect(media.safeFileName('')).toBe('image')
  })

  it('caps a very long name', () => {
    const long = `${'a'.repeat(300)}.png`
    expect(media.safeFileName(long).length).toBeLessThanOrEqual(84)
  })
})

describe('recognising pictures', () => {
  it('accepts the formats a browser can draw', () => {
    for (const name of ['a.png', 'a.jpg', 'a.jpeg', 'a.gif', 'a.webp', 'a.svg', 'a.avif']) {
      expect(media.isImageFile(name), name).toBe(true)
    }
  })

  it('rejects everything else', () => {
    for (const name of ['a.pdf', 'a.exe', 'a.js', 'a', 'a.png.exe']) {
      expect(media.isImageFile(name), name).toBe(false)
    }
  })
})

describe('the library is the files on disk', () => {
  it('lists pictures and ignores everything else', async () => {
    await writeFile(path.join(root, 'logo.png'), 'x')
    await writeFile(path.join(root, 'notes.txt'), 'x')
    await mkdir(path.join(root, 'assets'), { recursive: true })
    await writeFile(path.join(root, 'assets', 'hero.jpg'), 'x')

    const images = await media.listImages()
    expect(images.map((i) => i.src).sort()).toEqual(['/assets/hero.jpg', '/logo.png'])
  })

  it('returns paths the browser can ask for directly', async () => {
    await writeFile(path.join(root, 'uploads', 'a.png'), 'x')
    const images = await media.listImages()
    expect(images[0].src).toBe('/uploads/a.png')
  })
})

describe('uploads', () => {
  const png = () => Buffer.from('fake png bytes')

  it('lands in uploads/ and returns the path the browser asks for', async () => {
    const src = await media.saveUpload('Hero Shot.png', png())
    expect(src).toBe('/uploads/hero-shot.png')
    expect(await readFile(path.join(root, 'uploads', 'hero-shot.png'), 'utf8')).toBe(
      'fake png bytes',
    )
  })

  it('numbers a colliding name rather than overwriting the existing picture', async () => {
    await media.saveUpload('hero.png', Buffer.from('first'))
    const second = await media.saveUpload('hero.png', Buffer.from('second'))

    expect(second).toBe('/uploads/hero-2.png')
    expect(await readFile(path.join(root, 'uploads', 'hero.png'), 'utf8')).toBe('first')
  })

  it('refuses a file that is not a picture', async () => {
    await expect(media.saveUpload('script.js', png())).rejects.toThrow(/isn’t a picture/i)
  })

  it('refuses a picture over the cap, with the size in the message', async () => {
    const big = Buffer.alloc(media.MAX_UPLOAD_BYTES + 1)
    await expect(media.saveUpload('big.png', big)).rejects.toThrow(/8 MB/)
  })

  it('refuses an empty file', async () => {
    await expect(media.saveUpload('empty.png', Buffer.alloc(0))).rejects.toThrow(/empty/i)
  })

  it('cannot be talked into writing outside uploads/', async () => {
    const src = await media.saveUpload('../../escape.png', png())
    expect(src).toBe('/uploads/escape.png')
    const files = await readdir(path.join(root, 'uploads'))
    expect(files).toContain('escape.png')
  })

  it('leaves no temp files behind', async () => {
    await media.saveUpload('hero.png', png())
    const files = await readdir(path.join(root, 'uploads'))
    expect(files.filter((f) => f.includes('.tmp'))).toEqual([])
  })
})
