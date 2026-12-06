import { NextResponse } from 'next/server'
import { appUrl, safePath } from '@/lib/config'
import { supabase } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const db = await supabase()
  const code = params.get('code')
  if (db && code) {
    const { error } = await db.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(new URL(safePath(params.get('next')), appUrl()))
  }
  return NextResponse.redirect(new URL('/login?error=The+email+link+is+invalid+or+expired.', appUrl()))
}
