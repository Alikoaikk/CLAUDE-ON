/**
 * The reveal switch, carried by context so one rule serves every section.
 *
 * A page or a row can turn entrance animation off (`reveal: false`, stored as
 * absence when on). The motion wrappers consult this instead of each section
 * component forwarding a prop — and when it is off, everything renders its
 * final state immediately, exactly like `prefers-reduced-motion`.
 */

import { createContext, useContext } from 'react'

export const RevealContext = createContext(true)

/** Whether entrance animation is on for the band being rendered. */
export const useRevealOn = () => useContext(RevealContext)
