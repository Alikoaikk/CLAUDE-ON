/**
 * The editor's furniture.
 *
 * A tool, not a showcase: neutral surfaces, system UI type, compact controls,
 * one accent reserved for the primary action. Nothing here reads the public
 * site's tokens, so a restyle of the site never changes the editor — and the
 * editor never inherits the site's serif display face, motion or glass.
 *
 * Every control says what it *does*. State is carried by wording as well as
 * colour, never colour alone. (design.md §9)
 */

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'

/* --------------------------------- buttons --------------------------------- */

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-1.5 rounded-[var(--cms-radius)] border text-[13px] font-medium leading-none transition-colors disabled:cursor-not-allowed disabled:opacity-45'

const SIZES = {
  sm: 'h-7 px-2.5',
  md: 'h-8 px-3',
}

const VARIANTS = {
  primary:
    'border-transparent bg-[var(--cms-accent)] text-[var(--cms-accent-ink)] shadow-[var(--cms-shadow)] hover:bg-[var(--cms-accent-hover)]',
  secondary:
    'border-[var(--cms-line-strong)] bg-[var(--cms-panel)] text-[var(--cms-ink)] hover:bg-[var(--cms-sunken)]',
  quiet:
    'border-transparent bg-transparent text-[var(--cms-muted)] hover:bg-[var(--cms-sunken)] hover:text-[var(--cms-ink)]',
  danger:
    'border-transparent bg-[var(--cms-danger)] text-white hover:opacity-90',
  dangerQuiet:
    'border-[var(--cms-line-strong)] bg-[var(--cms-panel)] text-[var(--cms-danger)] hover:bg-[var(--cms-danger-soft)]',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof VARIANTS
  size?: keyof typeof SIZES
}) {
  return (
    <button
      type="button"
      {...props}
      className={`${BUTTON_BASE} ${SIZES[size]} ${VARIANTS[variant]} ${className}`}
    />
  )
}

/* ---------------------------------- fields ---------------------------------- */

export function Field({
  label,
  hint,
  children,
  className = '',
}: {
  label: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-[13px] font-medium text-[var(--cms-ink)]">{label}</span>
      {hint && (
        <span className="mt-0.5 block text-[12px] leading-snug text-[var(--cms-faint)]">{hint}</span>
      )}
      <span className="mt-1.5 block">{children}</span>
    </label>
  )
}

const CONTROL =
  'w-full rounded-[var(--cms-radius)] border border-[var(--cms-line-strong)] bg-[var(--cms-panel)] px-2.5 py-1.5 text-[13px] text-[var(--cms-ink)] outline-none transition-colors placeholder:text-[var(--cms-faint)] focus:border-[var(--cms-accent)] disabled:opacity-50'

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${CONTROL} ${props.className ?? ''}`} />
}

export function Textarea({ rows = 3, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={rows}
      {...props}
      className={`${CONTROL} resize-y leading-relaxed ${props.className ?? ''}`}
    />
  )
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${CONTROL} h-8 py-0 ${props.className ?? ''}`} />
}

/**
 * An ON/OFF switch. Carries wording as well as position — colour alone is not
 * a state anyone can read.
 */
export function Toggle({
  checked,
  onChange,
  onLabel = 'On',
  offLabel = 'Off',
  disabled,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  onLabel?: string
  offLabel?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 text-[13px] text-[var(--cms-ink)] disabled:opacity-50"
    >
      <span
        className={`relative h-[18px] w-8 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-[var(--cms-accent)]' : 'bg-[var(--cms-line-strong)]'
        }`}
      >
        <span
          className={`absolute top-[3px] h-3 w-3 rounded-full bg-white transition-all ${
            checked ? 'left-[17px]' : 'left-[3px]'
          }`}
        />
      </span>
      {checked ? onLabel : offLabel}
    </button>
  )
}

/* ----------------------------------- chips ----------------------------------- */

const CHIP_TONES = {
  neutral: 'border-[var(--cms-line-strong)] bg-[var(--cms-sunken)] text-[var(--cms-muted)]',
  hidden: 'border-[var(--cms-warn)]/35 bg-[var(--cms-warn-soft)] text-[var(--cms-warn)]',
  warn: 'border-[var(--cms-danger)]/35 bg-[var(--cms-danger-soft)] text-[var(--cms-danger)]',
  live: 'border-[var(--cms-ok)]/35 bg-[var(--cms-ok-soft)] text-[var(--cms-ok)]',
  /* a fact — in review, site-wide, sealed — not a state to worry about */
  info: 'border-[var(--cms-info)]/35 bg-[var(--cms-info-soft)] text-[var(--cms-info)]',
}

export function Chip({
  tone = 'neutral',
  children,
}: {
  tone?: keyof typeof CHIP_TONES
  children: ReactNode
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-[1px] text-[11px] font-medium whitespace-nowrap ${CHIP_TONES[tone]}`}
    >
      {children}
    </span>
  )
}

/* ---------------------------------- surfaces ---------------------------------- */

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-[var(--cms-radius-xl)] border border-[var(--cms-line)] bg-[var(--cms-panel)] shadow-[var(--cms-shadow-md)] ${className}`}
    >
      {children}
    </div>
  )
}

/** A section heading inside the editor — small, tracked, quiet. */
export function GroupLabel({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-[11px] font-semibold tracking-[0.06em] text-[var(--cms-faint)] uppercase">
      {children}
    </h2>
  )
}

/** Nothing here yet — and, where there is one, the way out of that. */
export function Empty({
  title,
  body,
  action,
}: {
  title: string
  body: string
  /** the single next step, so an empty screen is never a dead end */
  action?: ReactNode
}) {
  return (
    <div className="rounded-[var(--cms-radius-lg)] border border-dashed border-[var(--cms-line-strong)] px-6 py-10 text-center">
      <p className="text-[15px] font-medium text-[var(--cms-ink)]">{title}</p>
      <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-[var(--cms-muted)]">
        {body}
      </p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  )
}

const NOTICE_TONES = {
  error: 'border-[var(--cms-danger)]/30 bg-[var(--cms-danger-soft)] text-[var(--cms-danger)]',
  warn: 'border-[var(--cms-warn)]/30 bg-[var(--cms-warn-soft)] text-[var(--cms-warn)]',
  ok: 'border-[var(--cms-ok)]/30 bg-[var(--cms-ok-soft)] text-[var(--cms-ok)]',
  info: 'border-[var(--cms-info)]/30 bg-[var(--cms-info-soft)] text-[var(--cms-info)]',
}

export function Notice({
  tone,
  children,
}: {
  tone: keyof typeof NOTICE_TONES
  children: ReactNode
}) {
  return (
    <div
      // an error interrupts; a confirmation or a warning does not (design.md §9)
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-[var(--cms-radius)] border px-3 py-2 text-[13px] leading-relaxed ${NOTICE_TONES[tone]}`}
    >
      {children}
    </div>
  )
}

/** Monospace, for a path or an address the editor should read literally. */
export function Mono({ children }: { children: ReactNode }) {
  return (
    <span className="font-[family-name:var(--cms-mono)] text-[12px] text-[var(--cms-muted)]">
      {children}
    </span>
  )
}
