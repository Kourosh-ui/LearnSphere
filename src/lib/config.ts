import { z } from 'zod'

export const currencySchema = z.enum(['usd', 'eur', 'gbp', 'cad', 'aud', 'sgd'])
export function defaultCurrency() {
  return currencySchema.parse(process.env.DEFAULT_CURRENCY || 'usd')
}

export function appUrl() {
  const url = new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000')
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid application URL')
  return url.origin
}

export function publicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url && !key) return null
  if (!url || !key || !z.url({ protocol: /^https?$/ }).safeParse(url).success) {
    throw new Error('Supabase URL and publishable key must be configured together')
  }
  return { url, key }
}

export function safePath(value: string | null | undefined, fallback = '/account') {
  return value?.startsWith('/') && !value.startsWith('//') && !value.includes('\\') &&
    !/[\u0000-\u0020]/.test(value) ? value : fallback
}
