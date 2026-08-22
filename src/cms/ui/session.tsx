/**
 * The signed-in person, shared with every screen. The chrome decides what to
 * OFFER from this (a courtesy that saves a bounce); the server re-checks every
 * capability on every route — offering is never the enforcement.
 */

import { createContext, useContext } from 'react'
import type { Capability } from '../roles'
import type { SessionUser } from '../types'

export const SessionContext = createContext<SessionUser | null>(null)

export const useSession = (): SessionUser | null => useContext(SessionContext)

/** Client-side courtesy check, from the capabilities the server computed. */
export const useCan = (): ((cap: Capability) => boolean) => {
  const user = useSession()
  return (cap) => user?.capabilities.includes(cap) ?? false
}
