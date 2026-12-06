import { randomUUID } from 'node:crypto'
import { currentUser } from '@/lib/auth'
import { serviceClient } from '@/lib/supabase/admin'
import { json,read,uuid,type Table } from '@/lib/data'
import { PendingUploadSchema, fileRules, matchesFileSignature } from '@/lib/uploads'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const user = await currentUser()
  if (!user?.roles.includes('instructor')) return Response.json({ error: 'Instructor access required.' }, { status: 403 })
  if (!request.headers.get('content-type')?.includes('application/json')) return Response.json({ error: 'Invalid upload request.' }, { status: 400 })
  const input = PendingUploadSchema.safeParse(await request.json().catch(() => null))
  if (!input.success) return Response.json({ error: 'Choose a supported file and try again.' }, { status: 400 })
  const payload = input.data
  const rule = fileRules[payload.bucket]
  const extension = payload.name.split('.').at(-1)?.toLowerCase() ?? ''
  if (payload.size > (payload.mime === 'text/vtt' ? 1024 * 1024 : rule.limit) || !rule.types.some(type => type.mime === payload.mime && type.extensions.includes(extension))) {
    return Response.json({ error: rule.message }, { status: 400 })
  }
  try {
    const draft = json<{course: Table<'courses'>;version: Table<'course_versions'>} | null>(
      read(await user.db.rpc('author_course',{ p_course: payload.course })),null)
    if (!draft || draft.course.instructor_id !== user.id || !['draft','rejected'].includes(draft.course.status)) {
      return Response.json({ error: 'This draft is unavailable.' }, { status: 403 })
    }
    if (payload.bucket === 'course-thumbnails' ? payload.lesson !== null : !payload.lesson) {
      return Response.json({ error: 'Choose a valid lesson.' }, { status: 400 })
    }
    if (payload.lesson) {
      const lesson = read(await user.db.from('lessons').select('id,lesson_type').eq('id',payload.lesson).eq('version_id',draft.version.id).maybeSingle())
      if (!lesson || (payload.bucket === 'course-videos' && lesson.lesson_type !== 'video')) {
        return Response.json({ error: 'Choose a valid lesson.' }, { status: 400 })
      }
    }
    const service = serviceClient()
    const storage = service.storage.from(payload.bucket)
    const prefix = user.id + '/' + payload.course + '/' + draft.version.id + '/'
    if (payload.path) {
      const fileName = payload.path.slice(prefix.length)
      const suffix = '.' + extension
      if (!payload.path.startsWith(prefix) || !fileName.endsWith(suffix) || !uuid.safeParse(fileName.slice(0,-suffix.length)).success) {
        return Response.json({ error: 'Invalid upload path.' }, { status: 400 })
      }
      const signed = await storage.createSignedUrl(payload.path,60)
      if (signed.error) return Response.json({ error: 'Uploaded file could not be found.' }, { status: 400 })
      const file = await fetch(signed.data.signedUrl, { headers: { Range: 'bytes=0-511' }, cache: 'no-store' })
      const reader = file.body?.getReader()
      const first = await reader?.read()
      await reader?.cancel()
      if (!file.ok || !first?.value || !matchesFileSignature(payload.mime,first.value)) {
        return Response.json({ error: 'The file contents do not match the selected format.' }, { status: 400 })
      }
      read(await service.rpc('attach_media',{
        p_actor: user.id,p_course: payload.course,p_version: draft.version.id,p_lesson: payload.lesson!,
        p_bucket: payload.bucket,p_path: payload.path,p_name: payload.name,p_type: payload.mime,p_size: payload.size,
      }))
      return Response.json({ saved: true })
    }
    const path = prefix + randomUUID() + '.' + extension
    const signed = await storage.createSignedUploadUrl(path,{ upsert: false })
    if (signed.error) throw signed.error
    return Response.json({ path,token: signed.data.token })
  } catch (error) {
    console.error('LearnSphere upload failed', { name: error instanceof Error ? error.name : 'Unknown' })
    return Response.json({ error: 'Upload could not be saved. Check the Storage configuration and try again.' }, { status: 400 })
  }
}
