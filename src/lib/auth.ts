import 'server-only'
import { cache } from 'react'
import { redirect } from 'next/navigation'
import { supabase } from '@/lib/supabase/server'
import { read, UserError, type Role } from '@/lib/data'

export const currentUser = cache(async () => {
  const db = await supabase()
  if (!db) return null
  const { data: claims } = await db.auth.getClaims()
  const id = claims?.claims.sub
  if (!id) return null
  const [profileResult, roleResult] = await Promise.all([
    db.from('profiles').select('*').eq('id', id).maybeSingle(),
    db.from('user_roles').select('role').eq('user_id', id),
  ])
  const profile = read(profileResult)
  const roles = read(roleResult)?.map(row => row.role) ?? []
  if (!profile || profile.suspended_at) return null
  return { db, id, profile, roles, email: String(claims.claims.email ?? '') }
})

export async function requireUser(next = '/account') {
  const user = await currentUser()
  if (!user) redirect('/login?' + new URLSearchParams({ next }))
  return user
}

export async function requireRole(role: Role) {
  const user = await requireUser()
  if (!user.roles.includes(role)) redirect('/account?notice=This+workspace+requires+a+different+role.')
  return user
}

export const requireAdmin = () => requireRole('admin')
export const requireInstructor = () => requireRole('instructor')

export async function requireActiveEnrollment(version: string) {
  const user = await requireRole('student')
  const enrollment = read(await user.db.from('enrollments').select('*').eq('student_id', user.id)
    .eq('version_id', version).in('status', ['active', 'completed']).maybeSingle())
  if (!enrollment) throw new UserError('An active enrollment is required.')
  return { ...user, enrollment }
}
