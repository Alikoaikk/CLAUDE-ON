/**
 * The line that ends a lesson: mark it done.
 *
 * Deliberately the quietest band on the page — a hairline, a sentence and a
 * small control. It is the last thing a reader meets, and a loud closing panel
 * would compete with the lesson it is closing. The rule above it is the whole
 * decoration.
 *
 * Signed out there is nowhere to record anything, so the control is replaced by
 * a link to the sign-in page rather than a set of buttons that would quietly
 * forget. The band still appears: hiding it would leave the reader with no clue
 * that finishing this page could be remembered at all.
 */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { SectionContent } from '@shared/content'
import { useProgress } from '../../context/ProgressContext'
import ProgressToggle from '../../components/ui/ProgressToggle'
import { BAND } from './_tokens'
import { Rise } from './_kit'

export default function ProgressMarker({
  label,
  signedOutLabel,
  progressId,
}: SectionContent['progress_marker']) {
  const { user, states, setModuleState } = useProgress()
  /** the sentence a failed save leaves behind; the toggle itself snaps back */
  const [failure, setFailure] = useState<string | null>(null)

  // Mirrors the validator, which drops a row carrying no progress name: with
  // nothing to record against, this is a control that cannot control anything.
  if (!progressId) return null

  const state = states[progressId] ?? 'Not started'

  return (
    <div className={BAND.body}>
      <Rise>
        <div className="flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          {label && <p className="text-sm text-muted">{label}</p>}
          {user ? (
            <div className="flex flex-col items-start gap-2 sm:items-end">
              <ProgressToggle
                value={state}
                onChange={(value) => {
                  setFailure(null)
                  void setModuleState(progressId, value).then((err) => {
                    if (err) setFailure(`Could not save: ${err}`)
                  })
                }}
              />
              {failure && (
                <p role="status" className="text-xs text-coral">
                  {failure}
                </p>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex w-fit items-center rounded-full border border-line px-3.5 py-1.5 text-xs font-medium text-muted transition-colors hover:border-coral/40 hover:text-ink"
            >
              {signedOutLabel}
            </Link>
          )}
        </div>
      </Rise>
    </div>
  )
}
