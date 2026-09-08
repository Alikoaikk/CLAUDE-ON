import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { createPage } from '@cms/api'
import { checkSlug, slugify } from '@cms/slug'
import { Button, Field, Input, Notice, Panel, Textarea } from '@cms/ui/chrome'

export default function NewPage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  // the address follows the name until the editor takes it over
  const [slugTouched, setSlugTouched] = useState(false)
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const effectiveSlug = slugTouched ? slug : slugify(name)
  const shapeError = effectiveSlug ? checkSlug(effectiveSlug) : null

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (shapeError) {
      setError(shapeError)
      return
    }
    setBusy(true)
    setError(null)
    try {
      await createPage(effectiveSlug, name, description)
      navigate(`/admin/${effectiveSlug}`)
    } catch (err) {
      // returns state instead of navigating: a bad address shows next to the field
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <Link
        to="/admin"
        className="inline-flex items-center gap-1.5 text-[13px] text-[var(--cms-muted)] transition-colors hover:text-[var(--cms-ink)]"
      >
        <ArrowLeft size={14} /> All pages
      </Link>

      <h1 className="mt-3 text-[19px] font-semibold text-[var(--cms-ink)]">Create a page</h1>
      <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--cms-muted)]">
        It starts empty and switched off. Add blocks to it, then put it on the site when it’s ready.
      </p>

      <form onSubmit={submit} className="mt-5">
        <Panel className="space-y-4 p-4">
          <Field label="Page name" hint="What you’ll call it in this editor, and its browser tab title.">
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} />
          </Field>

          <Field
            label="Web address"
            hint="Where the page answers on the site. This can’t be changed later."
          >
            <span className="flex items-center gap-1">
              <span className="font-[family-name:var(--cms-mono)] text-[13px] text-[var(--cms-faint)]">
                /
              </span>
              <Input
                value={effectiveSlug}
                onChange={(e) => {
                  setSlugTouched(true)
                  setSlug(e.target.value)
                }}
              />
            </span>
          </Field>

          {shapeError && effectiveSlug && (
            <p className="text-[12px] text-[var(--cms-danger)]">{shapeError}</p>
          )}

          <Field label="Description" hint="A sentence for search results. Optional.">
            <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>

          {error && <Notice tone="error">{error}</Notice>}

          <Button
            type="submit"
            variant="primary"
            disabled={busy || !name.trim() || !effectiveSlug || Boolean(shapeError)}
          >
            {busy ? 'Creating…' : 'Create page'}
          </Button>
        </Panel>
      </form>
    </div>
  )
}
