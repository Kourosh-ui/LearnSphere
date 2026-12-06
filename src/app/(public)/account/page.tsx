import { redirect } from 'next/navigation'
import { signOut } from '@/actions/auth'
import { Button, ButtonLink, Notice, PageHeading, type Search } from '@/components/ui'
import { requireUser } from '@/lib/auth'

export default async function Account({ searchParams }: { searchParams: Promise<Search> }) {
  const [{ profile,roles,email }, search] = await Promise.all([requireUser(),searchParams])
  if (roles.length === 1 && roles[0] === 'student' && !search.notice && !search.error) redirect('/student/dashboard')
  return <section className="container page"><PageHeading title={'Welcome, ' + profile.full_name} subtitle={email} /><Notice search={search} />
    <div className="panel stack max-w-2xl"><h2>Your workspaces</h2><div className="inline">
      {roles.includes('student') && <ButtonLink href="/student/dashboard">Student dashboard</ButtonLink>}
      {roles.includes('instructor') && <ButtonLink href="/instructor/dashboard">Instructor dashboard</ButtonLink>}
      {roles.includes('admin') && <ButtonLink href="/admin/dashboard">Administration</ButtonLink>}
    </div><form action={signOut}><Button className="secondary">Sign out</Button></form></div>
  </section>
}
