import 'server-only'
import { redirect, unstable_rethrow } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { UserError } from '@/lib/data'

export async function act(path: string, operation: () => Promise<string | void>, success = 'Changes saved.') {
  let target: string | void
  try {
    target = await operation()
  } catch (error) {
    unstable_rethrow(error)
    if (!(error instanceof UserError)) console.error('LearnSphere action failed', { name: error instanceof Error ? error.name : 'Unknown' })
    redirect(path + (path.includes('?') ? '&' : '?') + new URLSearchParams({
      error: error instanceof UserError ? error.message : 'Something went wrong. Please try again.',
    }))
  }
  if (target) redirect(target)
  revalidatePath(path.split('?')[0])
  redirect(path + (path.includes('?') ? '&' : '?') + new URLSearchParams({ notice: success }))
}
