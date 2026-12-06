import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase/server'
import { serviceClient } from '@/lib/supabase/admin'
import { read, uuid } from '@/lib/data'

export async function GET(_request: Request, { params }: { params: Promise<{kind:string;id:string}> }) {
  const { kind,id } = await params
  const db = await supabase()
  if (!db || !uuid.safeParse(id).success) return new Response(null,{ status: 404 })
  let path: string | null | undefined
  let bucket: string
  let download: string | undefined
  if (kind === 'thumbnail' || kind === 'version-thumbnail') {
    const versionId = kind === 'thumbnail' ? read(await db.from('courses').select('published_version_id').eq('id',id).maybeSingle())?.published_version_id : id
    path = versionId ? read(await db.from('course_versions').select('thumbnail_path').eq('id',versionId).maybeSingle())?.thumbnail_path : null
    bucket = 'course-thumbnails'
  } else if (kind === 'video') {
    path = read(await db.from('lessons').select('video_path').eq('id',id).maybeSingle())?.video_path
    bucket = 'course-videos'
  } else if (kind === 'resource' || kind === 'caption') {
    const resource = read(await db.from('lesson_resources').select('file_path,file_name,file_type,file_size').eq('id',id).maybeSingle())
    if (kind === 'caption' && (!resource || resource.file_type !== 'text/vtt' || resource.file_size > 1024 * 1024)) return new Response(null,{ status:404 })
    path = resource?.file_path
    if (kind === 'resource') download = resource?.file_name
    bucket = 'lesson-resources'
  } else return new Response(null,{ status: 404 })
  if (!path) return new Response(null,{ status: 404, headers: { 'Cache-Control': 'private, no-store' } })
  const result = await serviceClient().storage.from(bucket).createSignedUrl(path,kind === 'video' ? 900 : 120,{ download })
  if (result.error || !result.data) return new Response(null,{ status: 404, headers: { 'Cache-Control': 'private, no-store' } })
  if (kind === 'caption') {
    const caption = await fetch(result.data.signedUrl,{ cache:'no-store' })
    if (!caption.ok) return new Response(null,{ status:404 })
    return new Response(caption.body,{ headers:{ 'Content-Type':'text/vtt; charset=utf-8','Cache-Control':'private, no-store' } })
  }
  return NextResponse.redirect(result.data.signedUrl,{ status: 307, headers: { 'Cache-Control': 'private, no-store' } })
}
