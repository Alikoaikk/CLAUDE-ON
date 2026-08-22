/**
 * The Supabase client, in a module of its own so the provider component file
 * exports only components (which is what keeps fast refresh working).
 *
 * If the environment variables are unset, `supabase` is null and the app
 * degrades gracefully — no login, progress not persisted — rather than
 * crashing.
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseReady = Boolean(supabaseUrl && supabaseAnonKey)

export const supabase = supabaseReady
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null
