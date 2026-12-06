import { z } from 'zod'
import { currentUser } from '@/lib/auth'

const schema = z.object({lesson:z.uuid(),position:z.number().int().min(0).max(86400)})
export async function POST(request:Request) {
  const user = await currentUser()
  if (!user?.roles.includes('student')) return Response.json({error:'Sign in to save progress.'},{status:401})
  if (!request.headers.get('content-type')?.includes('application/json')) return Response.json({error:'Invalid progress.'},{status:400})
  const payload = schema.safeParse(await request.json().catch(()=>null))
  if (!payload.success) return Response.json({error:'Invalid progress.'},{status:400})
  const result = await user.db.rpc('save_progress',{p_lesson:payload.data.lesson,p_position:payload.data.position})
  if (result.error) {
    console.error('Video progress failed',{code:result.error.code})
    return Response.json({error:'Progress could not be saved.'},{status:result.error.code==='P0001'?403:500})
  }
  return Response.json({saved:true})
}
