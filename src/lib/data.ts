import 'server-only'
import { z } from 'zod'
import type { Database, Json } from './database.types'

export type Table<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row']
export type Role = Database['public']['Enums']['app_role']
export const uuid = z.uuid()
export const levels = ['beginner', 'intermediate', 'advanced', 'all_levels'] as const
export const lessonTypes = ['text', 'video', 'resource', 'quiz'] as const

export class UserError extends Error {}
export function read<T>(response: { data: T; error: { code?: string; message: string } | null }): T {
  if (response.error) {
    console.error('LearnSphere database operation failed', { code: response.error.code })
    const code = response.error.code
    if (code === 'P0001') throw new UserError(response.error.message)
    if (code === '23505') throw new UserError('This record already exists or conflicts with another entry.')
    throw new UserError('The request could not be completed. Please try again.')
  }
  return response.data
}

export function input<T>(schema: z.ZodType<T>, value: unknown) {
  const parsed = schema.safeParse(value)
  if (!parsed.success) throw new UserError(parsed.error.issues[0]?.message || 'Check your entries and try again.')
  return parsed.data
}

export function json<T>(value: Json | null | undefined, fallback: T): T {
  return value == null ? fallback : value as T
}

export function field(form: FormData, name: string) {
  return String(form.get(name) ?? '')
}

export function list(value: string) {
  return value.split('\n').map(line => line.trim()).filter(Boolean)
}

export function parseJson(value: string): unknown {
  try { return JSON.parse(value) } catch { throw new UserError('The submitted data is invalid.') }
}
