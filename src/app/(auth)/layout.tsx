import Image from 'next/image'
import { Brand } from '@/components/layout'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <main className="auth-shell" id="main"><div className="auth-main"><Brand />{children}</div>
    <aside className="auth-side"><Image src="/images/hero.jpg" alt="" fill sizes="50vw" /><h2>Make time for what you want to learn.</h2><p>Pick up where you left off, whenever you’re ready.</p></aside>
  </main>
}
