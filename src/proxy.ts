import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { publicConfig } from '@/lib/config'
import type { Database } from '@/lib/database.types'

export async function proxy(request: NextRequest) {
  const config = publicConfig()
  let response = NextResponse.next({ request })
  if (!config) return response
  const client = createServerClient<Database>(config.url, config.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values) {
        for (const { name, value } of values) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of values) response.cookies.set(name, value, options)
        response.headers.set('Cache-Control', 'private, no-store')
      },
    },
  })
  await client.auth.getClaims()
  return response
}

export const config = { matcher: ['/((?!api/webhooks|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2)$).*)'] }
