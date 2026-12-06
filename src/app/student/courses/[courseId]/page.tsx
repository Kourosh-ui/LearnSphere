import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight,CheckCircle2,FileText } from 'lucide-react'
import { writeReview } from '@/actions/learning'
import { Badge,Breadcrumb,Button,ButtonLink,Notice,PageHeading,Select,Textarea,type Search } from '@/components/ui'
import { requireRole } from '@/lib/auth'
import { read,uuid } from '@/lib/data'
import { studentCourses } from '@/lib/workspace-data'

export default async function StudentCoursePage({params,searchParams}:{params:Promise<{courseId:string}>;searchParams:Promise<Search>}) {
  const [{courseId},search,{db,id},courses]=await Promise.all([params,searchParams,requireRole('student'),studentCourses()])
  if (!uuid.safeParse(courseId).success) notFound()
  const course=courses.find(c=>c.course_id===courseId)
  if (!course) notFound()
  const findings=await Promise.all([
    db.from('course_sections').select('*').eq('version_id',course.version_id).order('position'),
    db.from('lessons').select('id,title,section_id,position').eq('version_id',course.version_id).order('position'),
    db.from('lesson_progress').select('lesson_id,completed_at').eq('enrollment_id',course.id),
    db.from('course_reviews').select('rating,review_text').eq('course_id',courseId).eq('student_id',id).maybeSingle(),
  ])
  const sections=read(findings[0])??[],lessons=read(findings[1])??[],completed=new Set((read(findings[2])??[]).filter(l=>l.completed_at).map(l=>l.lesson_id))
  const review=read(findings[3])
  const href=(lesson:string)=>'/learn/'+course.slug+'/'+lesson
  return <><Breadcrumb items={[{label:'My courses',href:'/student/courses'},{label:course.title}]} />
    <PageHeading title={course.title} subtitle={'Instructor · '+course.instructor} action={course.lesson_id&&<ButtonLink href={href(course.lesson_id)}>Continue learning <ArrowRight size={17} /></ButtonLink>} />
    <Notice search={search} /><div className="grid-2"><section className="panel stack"><div className="split"><h2>Course curriculum</h2><Badge>{course.status}</Badge></div>
      <p>{course.progress}% of required lessons complete</p><progress max={100} value={course.progress} aria-label="Course progress" />
      {sections.map(section=><details className="setting" key={section.id} open><summary>{section.title}</summary><div className="stack">
        {lessons.filter(l=>l.section_id===section.id).map(l=><Link className="text-link" href={href(l.id)} key={l.id}>
          {completed.has(l.id)?<CheckCircle2 size={17}/>:<FileText size={17}/>} {l.title}</Link>)}</div></details>)}
      {course.status==='completed'&&<Link className="text-link" href="/student/certificates">View your certificate</Link>}
    </section><form action={writeReview} className="panel stack"><input type="hidden" name="course" value={course.course_id} /><h2>{review?'Edit your review':'Review this course'}</h2>
      <Select label="Rating" name="rating" defaultValue={review?.rating??5}>{[5,4,3,2,1].map(r=><option key={r} value={r}>{r} of 5</option>)}</Select>
      <Textarea label="Your review" name="review_text" defaultValue={review?.review_text} required maxLength={3000} /><div><Button>Save review</Button></div>
    </form></div>
  </>
}
