import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { publicConfig } from '@/lib/config'
import type { Database } from '@/lib/database.types'

export function serviceClient() {
  const config = publicConfig()
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!config || !secret) throw new Error('Server storage and payment configuration is missing')
  return createClient<Database>(config.url, secret, { auth: { persistSession: false, autoRefreshToken: false } })
}
