import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, BookOpen, Clock3, Play, Star } from 'lucide-react'
import { CourseImage } from '@/components/courses'
import { Badge, Breadcrumb, Button, ButtonLink, Notice, PageHeading, type Search } from '@/components/ui'
import { currentUser } from '@/lib/auth'
import { publicCourse } from '@/lib/catalogue'
import { read } from '@/lib/data'
import { duration, money } from '@/lib/format'
import { addToCart } from '@/actions/commerce'

export default async function CourseDetail({ params, searchParams }: { params: Promise<{slug:string}>; searchParams: Promise<Search> }) {
  const { slug } = await params
  const [course, user, search] = await Promise.all([publicCourse(slug),currentUser(),searchParams])
  if (!course) notFound()
  const { version } = course
  const allLessons = course.sections.flatMap(section => section.lessons)
  const owned = user ? read(await user.db.from('enrollments').select('id').eq('student_id',user.id).eq('course_id',course.id).in('status',['active','completed']).maybeSingle()) : null
  const coursePath = '/courses/' + course.slug
  return <section className="container page">
    <Breadcrumb items={[{ label: 'Courses', href: '/courses' }, { label: version.title }]} />
    <Notice search={search} />
    <div className="grid-2 course-detail">
      <div className="stack">
        <div className="inline">{course.category && <span className="badge">{course.category}</span>}<Badge>{version.difficulty_level}</Badge><span className="muted">{version.language}</span></div>
        <PageHeading title={version.title} />
        <p className="muted">Taught by <strong>{course.instructor.name}</strong>{course.review_count > 0 && <> · {course.rating} out of 5 ({course.review_count} reviews)</>}</p>
        <p className="prose-copy">{version.description}</p>
        <section className="panel"><h2>What you’ll learn</h2>
          {version.learning_outcomes.length ? <ul className="prose-list">{version.learning_outcomes.map((outcome,i) => <li key={i}>{outcome}</li>)}</ul> : <p className="muted">See the curriculum for course topics.</p>}
          <h3 className="mt-4">Requirements</h3>{version.requirements.length ? <ul className="prose-list">{version.requirements.map((item,i) => <li key={i}>{item}</li>)}</ul> : <p>No prerequisites listed.</p>}
        </section>
        <section className="panel stack"><h2>Course curriculum</h2><p className="muted">{course.sections.length} sections · {allLessons.length} lessons · {duration(allLessons.reduce((sum,lesson) => sum + lesson.duration_seconds,0))}</p>
          {course.sections.map(section => <details className="setting" key={section.id} open><summary>{section.title}</summary><p className="muted">{section.description}</p>
            {section.lessons.map(lesson => <div className="split py-2" key={lesson.id}><span className="inline"><BookOpen size={16} />{lesson.title}</span>
              {lesson.is_preview && <Link className="text-link" href={'/learn/' + course.slug + '/' + lesson.id}><Play size={14} /> Preview</Link>}</div>)}
          </details>)}
        </section>
        <section className="panel"><h2>Meet your instructor</h2><h3>{course.instructor.name}</h3><p className="prose-copy">{course.instructor.bio || 'Course instructor'}</p></section>
        <section className="panel"><h2>Student reviews</h2>{course.reviews.length ? course.reviews.map(review => <article className="review" key={review.id}>
          <strong className="inline"><Star size={16} /> {review.rating}/5 · {review.author}</strong><p className="prose-copy">{review.review_text}</p>
        </article>) : <p className="muted">This course has no reviews yet.</p>}</section>
      </div>
      <aside className="panel stack">
        <CourseImage path={version.thumbnail_path} id={course.id} />
        <h2>{money(version.price_amount,version.currency)}</h2>
        <p className="muted">One-time payment</p>
        {owned ? <ButtonLink href={'/student/courses/' + course.id}>Continue learning <ArrowRight size={17} /></ButtonLink> :
          user ? <form action={addToCart}><input type="hidden" name="course" value={course.id} /><input type="hidden" name="slug" value={course.slug} /><Button className="w-full">Add to cart <ArrowRight size={17} /></Button></form> :
            <ButtonLink href={'/login?' + new URLSearchParams({ next: coursePath })}>Sign in to enroll <ArrowRight size={17} /></ButtonLink>}
        <p className="inline muted"><Clock3 size={17} /> Learn on your schedule</p>
      </aside>
    </div>
  </section>
}
