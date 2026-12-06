import { createBrowserClient } from '@supabase/ssr'
import { publicConfig } from '@/lib/config'
import type { Database } from '@/lib/database.types'

export function browserSupabase() {
  const config = publicConfig()
  if (!config) throw new Error('Supabase is not configured')
  return createBrowserClient<Database>(config.url, config.key)
}
