import Link from 'next/link'
import { ArrowUpRight, BookOpen, ChevronDown, CircleUserRound, GraduationCap, ShoppingBag } from 'lucide-react'
import { currentUser } from '@/lib/auth'
import { ButtonLink } from './ui'

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return <Link href="/" className={'brand ' + (inverse ? 'brand-inverse' : '')} aria-label="LearnSphere home">
    <span className="brand-mark"><GraduationCap size={21} strokeWidth={2.2} /></span>Learn<span>Sphere</span>
  </Link>
}

export async function Navbar() {
  const user = await currentUser()
  return <header className="topbar"><div className="container nav">
    <Brand />
    <nav aria-label="Main navigation" className="main-nav">
      <Link href="/courses">Explore courses</Link><Link href="/about">About</Link><Link href="/contact">Contact</Link>
    </nav>
    <div className="nav-actions">
      <Link href="/cart" className="icon-link" aria-label="Shopping cart"><ShoppingBag size={20} /></Link>
      {user ? <details className="account-menu"><summary className="button small"><CircleUserRound size={17} /> My account <ChevronDown size={15} /></summary>
        <nav aria-label="Account shortcuts"><Link href="/account">Account overview</Link>
          {user.roles.includes('student')&&<Link href="/student/dashboard">Student dashboard</Link>}
          {user.roles.includes('instructor')&&<Link href="/instructor/dashboard">Instructor dashboard</Link>}
          {user.roles.includes('admin')&&<Link href="/admin/dashboard">Administration</Link>}
        </nav></details> :
        <><Link href="/login" className="sign-in">Sign in</Link><ButtonLink href="/register" className="small">Get started <ArrowUpRight size={15} /></ButtonLink></>}
    </div>
  </div></header>
}

export function Footer() {
  return <footer className="footer"><div className="container">
    <div className="footer-grid">
      <div><Brand inverse /><p>Build skills you can take anywhere.</p></div>
      <div><h3>Explore</h3><Link href="/courses">Course catalogue</Link><Link href="/about">About LearnSphere</Link></div>
      <div><h3>Support</h3><Link href="/contact">Contact</Link><Link href="/verify">Verify a certificate</Link></div>
      <div><h3>Legal</h3><Link href="/terms">Terms and conditions</Link><Link href="/privacy">Privacy policy</Link></div>
    </div><div className="footer-bottom"><span>© {new Date().getFullYear()} LearnSphere</span><span><BookOpen size={15} /> Keep learning</span></div>
  </div></footer>
}
