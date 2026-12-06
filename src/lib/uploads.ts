import { z } from 'zod'

export const fileRules = {
  'course-thumbnails': {
    limit: 5 * 1024 ** 2, message: 'Choose a JPEG, PNG, or WebP image up to 5 MB.',
    types: [{ mime: 'image/jpeg', extensions: ['jpg','jpeg'] }, { mime: 'image/png', extensions: ['png'] }, { mime: 'image/webp', extensions: ['webp'] }],
  },
  'course-videos': {
    limit: 500 * 1024 ** 2, message: 'Choose an MP4 or WebM video up to 500 MB.',
    types: [{ mime: 'video/mp4',extensions: ['mp4'] },{ mime: 'video/webm',extensions: ['webm'] }],
  },
  'lesson-resources': {
    limit: 25 * 1024 ** 2, message: 'Choose a PDF, plain text, or WebVTT file up to 25 MB.',
    types: [{ mime: 'application/pdf',extensions: ['pdf'] },{ mime: 'text/plain',extensions: ['txt'] },{ mime: 'text/vtt',extensions: ['vtt'] }],
  },
}

export const PendingUploadSchema = z.object({
  bucket: z.enum(['course-thumbnails','course-videos','lesson-resources']),
  course: z.uuid(), lesson: z.uuid().nullable(),
  name: z.string().min(1).max(150).regex(/^[^/\\\u0000-\u001f]+$/),
  mime: z.string().min(1).max(80), size: z.number().int().positive(),
  path: z.string().max(250).optional(),
})
export type UploadBucket = z.infer<typeof PendingUploadSchema>['bucket']

export function matchesFileSignature(mime: string, bytes: Uint8Array) {
  const text = new TextDecoder().decode(bytes.slice(0,16))
  switch (mime) {
    case 'application/pdf': return text.startsWith('%PDF-')
    case 'image/jpeg': return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    case 'image/png': return bytes[0] === 0x89 && text.slice(1,4) === 'PNG'
    case 'image/webp': return text.startsWith('RIFF') && text.slice(8,12) === 'WEBP'
    case 'video/mp4': return text.slice(4,8) === 'ftyp'
    case 'video/webm': return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3
    case 'text/vtt': return text.replace(/^\uFEFF/,'').startsWith('WEBVTT')
    case 'text/plain': return bytes.every(byte => byte >= 32 || [9,10,13].includes(byte))
    default: return false
  }
}
