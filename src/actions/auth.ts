'use server'

import { z } from 'zod'
import { redirect } from 'next/navigation'
import { supabase } from '@/lib/supabase/server'
import { appUrl, safePath } from '@/lib/config'
import { field, input, UserError } from '@/lib/data'
import { act } from './helpers'

const emailSchema = z.email({ error: 'Enter a valid email address.' }).max(254)
const passwordSchema = z.string().min(8, 'Use at least 8 characters.').max(72)
async function authClient() {
  const db = await supabase()
  if (!db) throw new UserError('Account features will be available once Supabase is configured.')
  return db.auth
}

export async function signIn(form: FormData) {
  const next = safePath(field(form, 'next'))
  const path = '/login?' + new URLSearchParams({ next })
  return act(path, async () => {
    const email = input(emailSchema, field(form, 'email'))
    const password = input(z.string().min(1).max(72), field(form, 'password'))
    const auth = await authClient()
    const { error, data } = await auth.signInWithPassword({ email, password })
    if (error || !data.user) throw new UserError('Check your email and password and try again.')
    const db = await supabase()
    const result = await db!.from('profiles').select('suspended_at').eq('id', data.user.id).maybeSingle()
    if (result.error || !result.data || result.data.suspended_at) {
      await auth.signOut()
      throw new UserError('This account is unavailable. Contact support if you need help.')
    }
    return next
  })
}

export async function register(form: FormData) {
  return act('/register', async () => {
    const full_name = input(z.string().trim().min(2, 'Enter your name.').max(120), field(form, 'full_name'))
    const email = input(emailSchema, field(form, 'email'))
    const password = input(passwordSchema, field(form, 'password'))
    const auth = await authClient()
    const next = safePath(field(form, 'next'))
    const { data, error } = await auth.signUp({
      email, password, options: { data: { full_name }, emailRedirectTo: appUrl() + '/auth/callback?' + new URLSearchParams({ next }) },
    })
    if (error) throw new UserError('Registration could not be completed. Check your details and try again.')
    if (data.session) return next
  }, 'Check your email for a link to confirm your account.')
}

export async function forgotPassword(form: FormData) {
  return act('/forgot-password', async () => {
    const email = input(emailSchema, field(form, 'email'))
    const auth = await authClient()
    const { error } = await auth.resetPasswordForEmail(email, { redirectTo: appUrl() + '/auth/callback?next=%2Freset-password' })
    if (error && error.status === 429) throw new UserError('Too many requests. Wait a few minutes and try again.')
  }, 'If an account exists for that address, a reset link is on its way.')
}

export async function resetPassword(form: FormData) {
  return act('/reset-password', async () => {
    const password = input(passwordSchema, field(form, 'password'))
    if (password !== field(form, 'confirmation')) throw new UserError('The passwords do not match.')
    const auth = await authClient()
    const { error } = await auth.updateUser({ password })
    if (error) throw new UserError('This reset link is invalid or expired. Request a new link.')
    return '/account?notice=Password+updated.'
  })
}

export async function signOut() {
  const db = await supabase()
  if (db) {
    const { error } = await db.auth.signOut({ scope: 'local' })
    if (error) redirect('/account?error=Unable+to+sign+out.+Try+again.')
  }
  redirect('/')
}
