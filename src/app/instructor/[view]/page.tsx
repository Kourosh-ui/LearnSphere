import { notFound } from 'next/navigation'
import { Plus } from 'lucide-react'
import { Badge, ButtonLink, Empty, Notice, PageHeading, Stat, Table, type Search } from '@/components/ui'
import { ProfilePanel, SettingsPanel } from '@/components/profile'
import { CoursesTable, EnrollmentsTable } from '@/components/workspace-tables'
import { requireInstructor } from '@/lib/auth'
import { authorCourses,dashboardStats,instructorAttempts } from '@/lib/workspace-data'
import { date,money } from '@/lib/format'

export default async function Instructor({ params,searchParams }: { params:Promise<{view:string}>; searchParams:Promise<Search> }) {
  const [{view},search,user] = await Promise.all([params,searchParams,requireInstructor()])
  const notice = <Notice search={search} />
  const create = <ButtonLink href="/instructor/courses/create"><Plus size={17} /> Create course</ButtonLink>
  if (view==='profile') return <>{notice}<ProfilePanel area="instructor" /></>
  if (view==='settings') return <>{notice}<SettingsPanel /></>
  if (view==='courses') return <><PageHeading title="Courses" subtitle="Manage your drafts and published courses." action={create} />{notice}<CoursesTable rows={await authorCourses('instructor')} area="instructor" /></>
  if (view==='dashboard'||view==='students'||view==='analytics') {
    const [stats,rows,attempts] = await Promise.all([dashboardStats('instructor'),authorCourses('instructor'),view==='students'?instructorAttempts():Promise.resolve([])])
    return <><PageHeading title={view==='dashboard'?'Welcome, '+user.profile.full_name:view==='students'?'Students':'Course analytics'}
      subtitle={view==='students'?'Recent enrollments and results across your courses.':'Manage your courses and track their performance.'} action={view==='dashboard'?create:undefined} />{notice}
      {view!=='students' && <div className="stats"><Stat label="Courses" value={stats.courses} /><Stat label="Published" value={stats.published} /><Stat label="Pending review" value={stats.pending} /><Stat label="Enrollments" value={stats.enrollments} /><Stat label="Gross sales" value={stats.gross.map(g=>money(g.amount,g.currency)).join(' · ')||'—'} /></div>}
      <div className="stack">
        {view!=='students' && <section className="stack"><h2>Course performance</h2><CoursesTable rows={rows} area="instructor" /></section>}
        {view!=='analytics' && <section className="stack"><h2>Recent enrollments</h2><EnrollmentsTable rows={stats.recent} /></section>}
        {view==='students' && <section className="stack"><h2>Recent quiz attempts</h2>{attempts.length ? <Table columns={['Quiz','Attempt','Score','Result','Submitted']}>{attempts.map(a=><tr key={a.id}><td>{a.quizzes?.title}</td><td>{a.attempt_number}</td><td>{a.score}/{a.maximum_score}</td><td><Badge>{a.passed?'passed':'failed'}</Badge></td><td>{date(a.submitted_at)}</td></tr>)}</Table> : <Empty title="No quiz attempts yet" />}</section>}
      </div></>
  }
  notFound()
}
