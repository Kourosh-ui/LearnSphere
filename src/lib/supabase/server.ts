import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { publicConfig } from '@/lib/config'
import type { Database } from '@/lib/database.types'

export async function supabase() {
  const config = publicConfig()
  if (!config) return null
  const jar = await cookies()
  return createServerClient<Database>(config.url, config.key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        try {
          for (const { name, value, options } of values) jar.set(name, value, options)
        } catch {
          // The proxy refreshes cookies for Server Components.
        }
      },
    },
  })
}
