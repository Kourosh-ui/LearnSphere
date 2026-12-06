import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight, Star } from 'lucide-react'
import { thumbnail, type CatalogueCourse } from '@/lib/catalogue'
import { money, titleCase } from '@/lib/format'

export function CourseImage({ id, path, type }: { id: string; path: string | null; type?: string }) {
  const src = thumbnail(path, id, type)
  return <div className="card-media"><Image src={src} alt="" fill sizes="(max-width: 600px) 100vw, 400px" unoptimized={src.startsWith('/api/')} /></div>
}

export function CourseCard({ course }: { course: CatalogueCourse }) {
  return <Link className="course-card" href={'/courses/' + course.slug}>
    <CourseImage path={course.thumbnail_path} id={course.id} />
    <div className="card-body">
      <div className="card-meta"><span className="badge">{course.category || titleCase(course.difficulty_level)}</span>
        {course.rating > 0 && <span className="inline"><Star size={15} className="text-amber-600" /> {course.rating.toFixed(1)}</span>}</div>
      <h3>{course.title}</h3><p className="muted">{course.instructor}</p>
      <div className="card-meta"><strong>{money(course.price_amount, course.currency)}</strong><ArrowUpRight size={18} /></div>
    </div>
  </Link>
}
