import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { CourseImage } from '@/components/courses'
import { ProfilePanel,SettingsPanel } from '@/components/profile'
import { Badge,ButtonLink,Empty,Notice,PageHeading,Pagination,Stat,Table,param,type Search } from '@/components/ui'
import { requireRole } from '@/lib/auth'
import { read } from '@/lib/data'
import { date,money } from '@/lib/format'
import { studentCourses,type StudentCourse } from '@/lib/workspace-data'

function EnrollmentCards({courses}:{courses:StudentCourse[]}) {
  if (!courses.length) return <Empty title="No enrolled courses"><ButtonLink href="/courses">Explore courses</ButtonLink></Empty>
  return <div className="course-grid">{courses.map(course=><article className="course-card" key={course.id}>
    <CourseImage id={course.version_id} path={course.thumbnail_path} type="version-thumbnail" />
    <div className="card-body"><div className="split"><Badge>{course.status}</Badge><span className="muted text-xs">Enrolled {date(course.enrolled_at)}</span></div>
      <h3><Link href={'/student/courses/'+course.course_id}>{course.title}</Link></h3><p className="muted">{course.instructor}</p>
      <progress value={course.progress} max={100} aria-label={'Progress in '+course.title} /><p>{course.progress}% complete</p>
      <div><ButtonLink href={course.lesson_id?'/learn/'+course.slug+'/'+course.lesson_id:'/student/courses/'+course.course_id} className="small">Continue learning <ArrowRight size={16} /></ButtonLink></div>
    </div>
  </article>)}</div>
}
export default async function Student({params,searchParams}:{params:Promise<{view:string}>;searchParams:Promise<Search>}) {
  const [{view},search,user]=await Promise.all([params,searchParams,requireRole('student')])
  const notice=<Notice search={search} />
  const {db,id}=user
  if (view==='profile') return <>{notice}<ProfilePanel area="student" /></>
  if (view==='settings') return <>{notice}<SettingsPanel /></>
  if (view==='dashboard'||view==='courses') {
    const courses=await studentCourses()
    if (view==='courses') return <><PageHeading title="My courses" action={<ButtonLink className="secondary" href="/courses">Explore catalogue</ButtonLink>} />{notice}<EnrollmentCards courses={courses} /></>
    const certs=await db.from('certificates').select('id,enrollments!inner(student_id)',{count:'exact',head:true}).eq('enrollments.student_id',id)
    read(certs)
    return <><PageHeading title={'Welcome, '+user.profile.full_name} subtitle="Pick up where you left off and track your progress." />{notice}
      <div className="stats"><Stat label="Enrolled courses" value={courses.length} /><Stat label="In progress" value={courses.filter(c=>c.status==='active').length} />
        <Stat label="Completed" value={courses.filter(c=>c.status==='completed').length} /><Stat label="Certificates" value={certs.count??0} /></div>
      <section className="stack"><div className="split"><h2>Recently accessed courses</h2><Link className="text-link" href="/student/courses">View all courses</Link></div><EnrollmentCards courses={courses.slice(0,3)} /></section>
      {!!courses.length&&<section className="stack mt-5"><h2>Recent learning activity</h2><Table columns={['Course','Progress','Last activity']}>
        {courses.slice(0,5).map(course=><tr key={course.id}><td>{course.title}</td><td>{course.progress}%</td><td>{date(course.last_activity)}</td></tr>)}</Table></section>}
    </>
  }
  if (view==='orders') {
    const page=Math.min(10000,Math.max(1,Number.parseInt(param(search,'page'),10)||1))
    const start=(page-1)*25
    const response=await db.from('orders').select('*,order_items(course_title_snapshot)',{count:'exact'}).eq('buyer_id',id).order('created_at',{ascending:false}).range(start,start+24)
    const orders=read(response)??[]
    return <><PageHeading title="Orders" subtitle="View your purchase history and payment status." />{notice}
      {orders.length?<Table columns={['Courses','Total','Status','Ordered','Details']}>{orders.map(order=><tr key={order.id}>
        <td>{order.order_items.map(i=>i.course_title_snapshot).join(', ')}</td><td>{money(order.total_amount,order.currency)}</td><td><Badge>{order.status}</Badge></td><td>{date(order.created_at)}</td>
        <td><Link className="text-link" href={'/checkout/success?order='+order.id}>View order</Link></td></tr>)}</Table>:<Empty title="No orders yet" />}
      <Pagination path="/student/orders" page={page} total={response.count??0} size={25} /></>
  }
  if (view==='certificates') {
    const records=read(await db.from('certificates').select('*,enrollments!inner(student_id)').eq('enrollments.student_id',id).order('issued_at',{ascending:false}))??[]
    return <><PageHeading title="Certificates" subtitle="Print or share your verified learning achievements." />{notice}
      {records.length?<Table columns={['Course','Recipient','Issued','Certificate']}>{records.map(cert=><tr key={cert.id}><td>{cert.course_title}</td><td>{cert.student_name}</td><td>{date(cert.issued_at)}</td>
        <td><Link href={'/student/certificates/'+cert.id} className="text-link">View certificate</Link></td></tr>)}</Table>:<Empty title="No certificates yet"><p>Complete a course and any required final assessment to earn a certificate.</p></Empty>}</>
  }
  notFound()
}
