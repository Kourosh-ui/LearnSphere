import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Award, BarChart3, BookOpen, BriefcaseBusiness, CheckCircle2, Clock3, Code2, Compass, Layers3, Search, Shapes, Video } from 'lucide-react'
import { Button, ButtonLink, Empty, Stat } from '@/components/ui'
import { CourseCard } from '@/components/courses'
import { catalogue, categories, platformStats, publicCourse, starterCategories } from '@/lib/catalogue'

const categoryIcons = { development: Code2, design: Shapes, 'data-science': BarChart3, business: BriefcaseBusiness }
const steps = [
  { icon: Compass, title: 'Find your next skill', text: 'Explore courses by topic, level, or price and preview lessons before enrolling.' },
  { icon: Video, title: 'Learn on your schedule', text: 'Work through videos, readings, exercises, and quizzes at your own pace.' },
  { icon: Award, title: 'Earn your certificate', text: 'Complete the required lessons and assessments to earn a verifiable certificate.' },
]

export default async function Home() {
  const [featured, topics, stats] = await Promise.all([catalogue({ sort: 'popular' }, 1, 3), categories(), platformStats()])
  const testimonial = featured.items[0] ? (await publicCourse(featured.items[0].slug))?.reviews.find(review => review.rating >= 4) : undefined
  return <>
    <section className="hero"><div className="container hero-inner">
      <div className="hero-copy">
        <span className="eyebrow"><span className="pip" /> The online learning platform</span>
        <h1>Learn something that moves you <em>forward.</em></h1>
        <p>Build skills that matter with practical, instructor-led courses you can take at your own pace.</p>
        <form className="hero-search" action="/courses" role="search">
          <Search size={21} aria-hidden="true" />
          <input type="search" name="q" aria-label="Search courses" maxLength={120} placeholder="What do you want to learn?" />
          <Button>Find courses <ArrowRight size={17} /></Button>
        </form>
        <div className="hero-points">
          <span><CheckCircle2 size={15} /> One-time payment</span>
          <span><Clock3 size={15} /> Learn at your pace</span>
          <span><Award size={15} /> Earn a certificate</span>
        </div>
      </div>
      <div className="hero-media">
        <div className="hero-image"><Image src="/images/hero.jpg" alt="Learners working together around a table" fill preload sizes="(max-width: 760px) 100vw, 55vw" /></div>
        <div className="hero-card"><span className="soft-icon"><Layers3 size={21} /></span><div><strong>Learn by doing</strong><small>Lessons, resources, and quizzes</small></div></div>
      </div>
    </div></section>
    <section className="section"><div className="container">
      <div className="section-head"><div><span className="eyebrow">Browse by topic</span><h2>Find what interests you</h2></div><Link className="text-link" href="/courses">View catalogue <ArrowRight size={17} /></Link></div>
      <div className="category-grid">{(topics.length ? topics : starterCategories).map(topic => {
        const Icon = categoryIcons[topic.slug as keyof typeof categoryIcons] || BookOpen
        return <Link className="category-link" key={topic.slug} href={'/courses?' + new URLSearchParams({ category: topic.slug })}><span className="soft-icon"><Icon size={21} /></span>{topic.name}<ArrowRight size={17} /></Link>
      })}</div>
    </div></section>
    <section className="section tint"><div className="container">
      <div className="section-head"><div><span className="eyebrow">Course catalogue</span><h2>Featured courses</h2></div><Link className="text-link" href="/courses">Browse all courses <ArrowRight size={17} /></Link></div>
      {featured.items.length ? <div className="course-grid">{featured.items.map(course => <CourseCard key={course.id} course={course} />)}</div> :
        <Empty title="New courses will appear here"><p>Explore the catalogue for available courses.</p></Empty>}
      {stats && <div className="stats mt-5">
        <Stat label="Published courses" value={stats.courses} /><Stat label="Course instructors" value={stats.instructors} /><Stat label="Certificates earned" value={stats.certificates} />
      </div>}
    </div></section>
    <section className="section container">
      <div className="section-head"><h2>How LearnSphere works</h2></div>
      <div className="steps">{steps.map(({ icon: Icon, title, text }) => <article className="panel" key={title}><span className="soft-icon"><Icon size={21} /></span><h3>{title}</h3><p>{text}</p></article>)}</div>
      {testimonial && <figure className="panel mt-5"><blockquote className="prose-copy">“{testimonial.review_text}”</blockquote><figcaption className="muted mt-2">{testimonial.author} · {featured.items[0].title}</figcaption></figure>}
    </section>
    <section className="container pb-16"><div className="cta"><div><h2>Share what you know.</h2><p>Build a course with structured lessons and assessments, then submit it for review.</p></div>
      <ButtonLink className="light" href="/contact">Teach on LearnSphere <ArrowRight size={18} /></ButtonLink>
    </div></section>
  </>
}
