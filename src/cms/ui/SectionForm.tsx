/**
 * Schema-driven from `SECTION_FIELDS` — **no per-section-type form code exists**.
 *
 * The whole section's content is held in React state as one object, so
 * arbitrarily nested lists work without inventing a form-encoding scheme, and
 * the save hands the server exactly the shape the validator expects.
 *
 * The edit screens split a section's fields semantically: words, pictures and
 * lists in the main column; every **top-level** switch, dropdown and number in
 * a sticky "Settings" rail (`only="settings"`), so an editor writing copy is
 * never interrupted by a "cards across" dropdown. Only top-level ones move — a
 * toggle inside a list item belongs to that item and stays beside its
 * siblings, or it is torn away from the card it describes. (design.md §9)
 */

import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react'
import { isSetting, type Field } from '../fields'
import { Button, Chip, Field as Labelled, Input, Select, Textarea, Toggle } from './chrome'
import ImagePicker from './ImagePicker'
import DestinationPicker from './DestinationPicker'

type Content = Record<string, unknown>

const asObject = (v: unknown): Content => (typeof v === 'object' && v !== null ? (v as Content) : {})
const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])

/** A field that wants the full width of its row. */
const isWide = (field: Field) =>
  field.kind === 'textarea' || field.kind === 'image' || field.kind === 'list' || field.kind === 'group'

/** A blank item for a list, shaped by its own field schema. */
function blankItem(fields: Field[]): Content {
  const item: Content = {}
  for (const f of fields) {
    if (f.kind === 'toggle') item[f.key] = false
    else if (f.kind === 'number') item[f.key] = f.min
    else if (f.kind === 'select') item[f.key] = f.options[0]?.value ?? ''
    else if (f.kind === 'strings' || f.kind === 'list') item[f.key] = []
    else if (f.kind === 'group') item[f.key] = blankItem(f.fields)
    else if (f.kind === 'link') item[f.key] = { label: '', href: '' }
    else item[f.key] = ''
  }
  return item
}

export function FieldInput({
  field,
  value,
  onChange,
}: {
  field: Field
  value: unknown
  onChange: (next: unknown) => void
}) {
  switch (field.kind) {
    case 'text':
      return (
        <Input
          value={typeof value === 'string' ? value : ''}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )

    case 'textarea':
      return (
        <Textarea
          rows={field.rows}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
        />
      )

    case 'image':
      return <ImagePicker value={typeof value === 'string' ? value : ''} onChange={onChange} />

    case 'video':
      return (
        <ImagePicker accept="video" value={typeof value === 'string' ? value : ''} onChange={onChange} />
      )

    case 'href':
      return <DestinationPicker value={typeof value === 'string' ? value : ''} onChange={onChange} />

    case 'link': {
      const link = asObject(value)
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <Labelled label="Words on the button">
            <Input
              value={typeof link.label === 'string' ? link.label : ''}
              onChange={(e) => onChange({ ...link, label: e.target.value })}
            />
          </Labelled>
          <Labelled label="Goes to">
            <DestinationPicker
              value={typeof link.href === 'string' ? link.href : ''}
              onChange={(href) => onChange({ ...link, href })}
            />
          </Labelled>
        </div>
      )
    }

    case 'toggle':
      return (
        <Toggle
          checked={value === true}
          onChange={onChange}
          onLabel={field.onLabel}
          offLabel={field.offLabel}
        />
      )

    case 'number':
      return (
        <span className="flex items-center gap-2">
          <Input
            type="number"
            min={field.min}
            max={field.max}
            value={typeof value === 'number' ? value : field.min}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-20"
          />
          {field.unit && <span className="text-[12px] text-[var(--cms-muted)]">{field.unit}</span>}
        </span>
      )

    case 'select':
      return (
        <Select value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)}>
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      )

    case 'strings': {
      const items = asArray(value).map((v) => (typeof v === 'string' ? v : ''))
      const atMax = field.max !== undefined && items.length >= field.max
      return (
        <div className="space-y-1.5">
          {items.map((item, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <Input
                value={item}
                onChange={(e) => {
                  const next = items.slice()
                  next[i] = e.target.value
                  onChange(next)
                }}
              />
              <Button
                variant="quiet"
                size="sm"
                aria-label={`Remove ${field.itemLabel.toLowerCase()} ${i + 1}`}
                onClick={() => onChange(items.filter((_, j) => j !== i))}
                className="hover:text-[var(--cms-danger)]"
              >
                <Trash2 size={13} />
              </Button>
            </div>
          ))}
          <Button size="sm" disabled={atMax} onClick={() => onChange([...items, ''])}>
            <Plus size={13} /> Add {field.itemLabel.toLowerCase()}
          </Button>
          {atMax && (
            <p className="text-[12px] text-[var(--cms-faint)]">That’s the most this block can hold.</p>
          )}
        </div>
      )
    }

    case 'group': {
      const group = asObject(value)
      return (
        <div className="grid gap-3 rounded-[var(--cms-radius)] border border-[var(--cms-line)] bg-[var(--cms-sunken)] p-3 sm:grid-cols-3">
          {field.fields.map((sub) => (
            <Labelled key={sub.key} label={sub.label} hint={sub.hint}>
              <FieldInput
                field={sub}
                value={group[sub.key]}
                onChange={(next) => onChange({ ...group, [sub.key]: next })}
              />
            </Labelled>
          ))}
        </div>
      )
    }

    case 'list': {
      const items = asArray(value).map(asObject)
      const atMax = field.max !== undefined && items.length >= field.max
      const atMin = field.min !== undefined && items.length <= field.min

      const replace = (i: number, item: Content) =>
        onChange(items.map((existing, j) => (j === i ? item : existing)))

      const swap = (i: number, j: number) => {
        if (j < 0 || j >= items.length) return
        const next = items.slice()
        ;[next[i], next[j]] = [next[j], next[i]]
        onChange(next)
      }

      return (
        <div className="space-y-2">
          {items.map((item, i) => (
            <div
              key={i}
              className="rounded-[var(--cms-radius)] border border-[var(--cms-line)] bg-[var(--cms-sunken)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--cms-line)] px-2.5 py-1.5">
                <span className="text-[11px] font-medium text-[var(--cms-faint)]">
                  {field.itemLabel} {i + 1}
                </span>
                <div className="flex items-center gap-0.5">
                  <Button
                    variant="quiet"
                    size="sm"
                    disabled={i === 0}
                    aria-label="Move up"
                    onClick={() => swap(i, i - 1)}
                  >
                    <ChevronUp size={13} />
                  </Button>
                  <Button
                    variant="quiet"
                    size="sm"
                    disabled={i === items.length - 1}
                    aria-label="Move down"
                    onClick={() => swap(i, i + 1)}
                  >
                    <ChevronDown size={13} />
                  </Button>
                  <Button
                    variant="quiet"
                    size="sm"
                    disabled={atMin}
                    aria-label={`Remove ${field.itemLabel.toLowerCase()} ${i + 1}`}
                    title={atMin ? 'This block needs at least this many.' : undefined}
                    onClick={() => onChange(items.filter((_, j) => j !== i))}
                    className="hover:text-[var(--cms-danger)]"
                  >
                    <Trash2 size={13} />
                  </Button>
                </div>
              </div>

              <div className="grid gap-3 p-3 sm:grid-cols-2">
                {field.fields.map((sub) => (
                  <Labelled
                    key={sub.key}
                    label={sub.label}
                    hint={sub.hint}
                    className={isWide(sub) ? 'sm:col-span-2' : ''}
                  >
                    <FieldInput
                      field={sub}
                      value={item[sub.key]}
                      onChange={(next) => replace(i, { ...item, [sub.key]: next })}
                    />
                  </Labelled>
                ))}
              </div>
            </div>
          ))}

          <Button size="sm" disabled={atMax} onClick={() => onChange([...items, blankItem(field.fields)])}>
            <Plus size={13} /> Add {field.itemLabel.toLowerCase()}
          </Button>
          {atMax && (
            <p className="text-[12px] text-[var(--cms-faint)]">That’s the most this block can hold.</p>
          )}
        </div>
      )
    }
  }
}

export default function SectionForm({
  fields,
  content,
  onChange,
  sealed,
  only,
}: {
  fields: Field[]
  content: Content
  onChange: (next: Content) => void
  sealed?: boolean
  /** draw only the words (main column) or only the settings (the rail) */
  only?: 'words' | 'settings'
}) {
  const shown = fields.filter((f) =>
    only === 'settings' ? isSetting(f) : only === 'words' ? !isSetting(f) : true,
  )

  const set = (key: string, value: unknown) => onChange({ ...content, [key]: value })

  return (
    <div className="space-y-4">
      {sealed && only !== 'settings' && (
        <div className="flex items-start gap-2.5 rounded-[var(--cms-radius)] border border-[var(--cms-line)] bg-[var(--cms-sunken)] p-3">
          <Chip>Fixed layout</Chip>
          <p className="text-[12px] leading-relaxed text-[var(--cms-muted)]">
            You can change the words below. This block’s layout, spacing and movement are fixed, so
            it keeps working at every screen size without a designer looking at it.
          </p>
        </div>
      )}

      {shown.map((field) => (
        <Labelled key={field.key} label={field.label} hint={field.hint}>
          <FieldInput field={field} value={content[field.key]} onChange={(v) => set(field.key, v)} />
        </Labelled>
      ))}
    </div>
  )
}
