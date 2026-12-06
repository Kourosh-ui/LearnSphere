import 'server-only'
import { read, json, type Table } from '@/lib/data'
import { supabase } from '@/lib/supabase/server'

export type CatalogueCourse = {
  id: string; slug: string; title: string; description: string; thumbnail_path: string | null
  difficulty_level: string; language: string; price_amount: number; currency: string
  category: string | null; category_slug: string | null; instructor: string; rating: number; popularity: number
}
export type Curriculum = {
  id: string; title: string; description: string
  lessons: { id: string; title: string; duration_seconds: number; lesson_type: string; is_preview: boolean }[]
}[]
export type Review = { id: string; rating: number; review_text: string; created_at: string; author: string }
export type PublicCourse = {
  id: string; slug: string; version: Table<'course_versions'>; category: string | null; sections: Curriculum
  instructor: { name: string; bio: string; avatar_path: string | null }; reviews: Review[]; rating: number | null; review_count: number
}

export const starterCategories = [
  { slug: 'development', name: 'Development' }, { slug: 'design', name: 'Design' },
  { slug: 'data-science', name: 'Data science' }, { slug: 'business', name: 'Business' },
]

export function thumbnail(path: string | null, id: string, type = 'thumbnail') {
  if (path && ['demo:design', 'demo:development', 'demo:data'].includes(path)) return '/images/' + path.slice(5) + '.jpg'
  return path ? '/api/media/' + type + '/' + id : '/images/development.jpg'
}

export async function catalogue(filters: Record<string, string>, page = 1, size = 9) {
  const db = await supabase()
  if (!db) return { items: [], total: 0 } as { items: CatalogueCourse[]; total: number }
  return json(read(await db.rpc('catalogue', {
    p_query: filters.q || '', p_category: filters.category || '', p_level: filters.level || '',
    p_price: filters.price || '', p_sort: filters.sort || 'newest', p_page: page, p_size: size,
  })), { items: [] as CatalogueCourse[], total: 0 })
}

export async function categories() {
  const db = await supabase()
  return db ? read(await db.from('categories').select('*').order('name')) ?? [] : []
}

export async function publicCourse(slug: string) {
  const db = await supabase()
  return db ? json<PublicCourse | null>(read(await db.rpc('course_public', { p_slug: slug })), null) : null
}

export async function platformStats() {
  const db = await supabase()
  return db ? json<{ courses: number; instructors: number; certificates: number } | null>(read(await db.rpc('platform_stats')), null) : null
}
