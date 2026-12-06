'use server'

import { z } from 'zod'
import { requireAdmin } from '@/lib/auth'
import { field,input,read,uuid } from '@/lib/data'
import { act } from './helpers'

const slug = z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/,'Use lowercase letters, numbers, and hyphens in the slug.')
const paths = /^\/admin\/(?:users|students|instructors|categories|reviews|courses\/[0-9a-f-]{36})$/
export async function adminOperation(form:FormData) {
  const target = field(form,'path')
  const path = paths.test(target) ? target : '/admin/dashboard'
  return act(path,async ()=>{
    const {db} = await requireAdmin()
    const op = input(z.enum(['approve','reject','archive','grant-instructor','remove-instructor','suspend','reactivate','category-save','category-delete','review-hide','review-show']),field(form,'operation'))
    const id = field(form,'id') || null
    const data = op === 'reject' ? { feedback:input(z.string().trim().min(1,'Enter revision feedback.').max(2000),field(form,'feedback')) } :
      op === 'category-save' ? {
        name:input(z.string().trim().min(1).max(80),field(form,'name')),
        slug:input(slug,field(form,'slug')),description:input(z.string().trim().max(2000),field(form,'description')),
      } : {}
    read(await db.rpc('admin_operation',{ p_op:op,p_id:op==='category-save'&&id===null?null:input(uuid,id),p_data:data }))
  })
}
