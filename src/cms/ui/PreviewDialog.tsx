/**
 * The preview — **the only one**, opened from the save bar as a native <dialog>
 * + showModal(): the focus trap, the Esc key and the inert background come from
 * the browser rather than hand-rolled, and the top layer is what lets it escape
 * any backdrop-blur containing block. (spec §11.4)
 *
 * Full screen on demand has no breakpoint to be on the wrong side of: a band
 * judged at ~55% in half a working column answers "is a hero there", not "does
 * this hero look right" — which is exactly why the small always-on frame that
 * used to sit above the form was removed rather than kept alongside this. The
 * frame mounts ONLY while the window is open, so a screen at rest pays nothing.
 *
 * No keyboard shortcut on purpose: the obvious one is ⌘P, and ⌘P prints.
 */

import { useEffect, useRef, useState } from 'react'
import { Maximize2, X } from 'lucide-react'
import type { SectionType } from '@shared/content'
import { SECTION_FIELDS } from '../fields'
import { Button } from './chrome'
import LivePreview, { FRAME_HEIGHT } from './LivePreview'

export default function PreviewDialog({
  type,
  content,
  background,
  reveal,
}: {
  type: SectionType
  content: unknown
  background?: string
  reveal?: boolean
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const meta = SECTION_FIELDS[type]

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  // A block that cannot be framed still owes the editor the reason. This used
  // to be said by the inline preview, which is gone; returning null here would
  // leave a screen with no preview and no explanation for why.
  if (meta.noLivePreview) {
    return (
      <span className="text-[12px] leading-snug text-[var(--cms-faint)]">
        This block moves as the page scrolls, so it can’t be shown in a frame — view the page to
        see it.
      </span>
    )
  }

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)} title="See it full screen">
        <Maximize2 size={13} /> Preview
      </Button>

      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          // a click on the backdrop (the dialog element itself) closes it
          if (e.target === dialogRef.current) setOpen(false)
        }}
        className="m-auto h-[min(92vh,64rem)] w-[min(96vw,80rem)] rounded-[var(--cms-radius-xl)] border border-[var(--cms-line)] bg-[var(--cms-bg)] p-0 backdrop:bg-black/60"
      >
        {open && (
          <div className="cms flex h-full flex-col" data-cms-theme={document.querySelector('.cms')?.getAttribute('data-cms-theme') ?? undefined}>
            <div className="flex items-center justify-between border-b border-[var(--cms-line)] px-4 py-2.5">
              <p className="text-[13px] font-medium text-[var(--cms-ink)]">
                {meta.label} — as it will really look
              </p>
              <Button variant="quiet" size="sm" onClick={() => setOpen(false)} aria-label="Close">
                <X size={15} />
              </Button>
            </div>
            <div className="cms-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
              <LivePreview
                type={type}
                content={content}
                background={background}
                reveal={reveal}
                follow
                eager
                height={FRAME_HEIGHT}
              />
            </div>
          </div>
        )}
      </dialog>
    </>
  )
}
