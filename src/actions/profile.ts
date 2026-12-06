'use server'

import sharp from 'sharp'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { requireRole } from '@/lib/auth'
import { field, input, read, UserError } from '@/lib/data'
import { serviceClient } from '@/lib/supabase/admin'
import { act } from './helpers'

export async function saveProfile(form: FormData) {
  const role = input(z.enum(['student','instructor','admin']),field(form,'area'))
  return act('/' + role + '/profile', async () => {
    const { db,id } = await requireRole(role)
    const full_name = input(z.string().trim().min(2,'Enter a full name.').max(120),field(form,'full_name'))
    const bio = input(z.string().trim().max(2000),field(form,'bio'))
    read(await db.from('profiles').update({ full_name,bio }).eq('id',id))
  })
}

export async function saveAvatar(form: FormData) {
  const role = input(z.enum(['student','instructor']),field(form,'area'))
  return act('/' + role + '/profile', async () => {
    const { id,profile } = await requireRole(role)
    const file = form.get('avatar')
    if (!(file instanceof File) || file.size < 1 || file.size > 5 * 1024 * 1024 ||
        !['image/jpeg','image/png','image/webp'].includes(file.type) || !/\.(jpe?g|png|webp)$/i.test(file.name)) {
      throw new UserError('Choose a JPEG, PNG, or WebP image up to 5 MB.')
    }
    let image: Buffer
    try {
      const processor = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 32_000_000 })
      const metadata = await processor.metadata()
      if (!['jpeg','png','webp'].includes(metadata.format || '')) throw new Error('Invalid format')
      image = await processor.rotate().resize(400,400,{ fit: 'cover' }).webp({ quality: 84 }).toBuffer()
    } catch {
      throw new UserError('This image could not be read.')
    }
    const service = serviceClient()
    const storage = service.storage.from('avatars')
    const path = id + '/' + randomUUID() + '.webp'
    const upload = await storage.upload(path,image,{ contentType: 'image/webp', cacheControl: '3600' })
    if (upload.error) throw new UserError('Avatar upload failed.')
    const updated = await service.from('profiles').update({ avatar_path: path }).eq('id',id)
    if (updated.error) {
      await storage.remove([path])
      read(updated)
    }
    if (profile.avatar_path?.startsWith(id + '/')) await storage.remove([profile.avatar_path])
  }, 'Avatar updated.')
}
