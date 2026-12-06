import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { forgotPassword, register, resetPassword, signIn } from '@/actions/auth'
import { Button, Input, Notice, param, type Search } from '@/components/ui'
import { publicConfig, safePath } from '@/lib/config'

const modes = {
  login: { title: 'Welcome back', subtitle: 'Sign in to continue learning.', action: signIn, submit: 'Sign in' },
  register: { title: 'Create your account', subtitle: 'Start learning at your own pace.', action: register, submit: 'Create account' },
  'forgot-password': { title: 'Forgot your password?', subtitle: 'Enter your account email to request a reset link.', action: forgotPassword, submit: 'Send reset link' },
  'reset-password': { title: 'Set a new password', subtitle: 'Choose a password of at least eight characters.', action: resetPassword, submit: 'Update password' },
}
export default async function AuthPage({ params, searchParams }: { params: Promise<{ mode: string }>; searchParams: Promise<Search> }) {
  const [{ mode },search] = await Promise.all([params,searchParams])
  if (!Object.hasOwn(modes,mode)) notFound()
  const view = modes[mode as keyof typeof modes]
  const next = safePath(param(search,'next'))
  return <div className="auth-form stack"><h1>{view.title}</h1><p className="muted">{view.subtitle}</p>
    <Notice search={search} />
    {!publicConfig() && <p className="muted">Account features will be available once Supabase is configured.</p>}
    <form action={view.action} className="stack">
      <input type="hidden" name="next" value={next} />
      {mode === 'register' && <Input label="Full name" name="full_name" autoComplete="name" minLength={2} maxLength={120} required />}
      {mode !== 'reset-password' && <Input label="Email address" name="email" type="email" autoComplete="email" maxLength={254} required />}
      {mode !== 'forgot-password' && <Input label="Password" name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'login' ? 1 : 8} maxLength={72} required />}
      {mode === 'reset-password' && <Input label="Confirm password" name="confirmation" type="password" autoComplete="new-password" minLength={8} required />}
      {mode === 'register' && <p className="muted text-sm">By registering you agree to our <Link href="/terms" className="text-link">Terms</Link> and <Link href="/privacy" className="text-link">Privacy policy</Link>.</p>}
      {mode === 'login' && <Link className="text-link text-sm" href="/forgot-password">Forgot password?</Link>}
      <Button>{view.submit} <ArrowRight size={17} /></Button>
    </form>
    {mode === 'login' ? <p>New to LearnSphere? <Link className="text-link" href={'/register?' + new URLSearchParams({ next })}>Create an account</Link></p> :
      <Link className="text-link" href={'/login?' + new URLSearchParams({ next })}>Back to sign in</Link>}
  </div>
}
