import Link from 'next/link'
import { notFound,redirect } from 'next/navigation'
import { ArrowLeft,ArrowRight,CheckCircle2,Download,FileText,Lock } from 'lucide-react'
import { completeLesson,submitQuiz } from '@/actions/learning'
import { LessonVideo } from '@/components/video'
import { Badge,Breadcrumb,Button,ButtonLink,Notice,PageHeading,type Search } from '@/components/ui'
import { currentUser } from '@/lib/auth'
import { publicCourse } from '@/lib/catalogue'
import { read,uuid } from '@/lib/data'
import { supabase } from '@/lib/supabase/server'

export default async function LessonPage({ params,searchParams }: {params:Promise<{slug:string;lessonId:string}>;searchParams:Promise<Search>}) {
  const [{slug,lessonId},search,user,db] = await Promise.all([params,searchParams,currentUser(),supabase()])
  if (!db||!uuid.safeParse(lessonId).success) notFound()
  const path = '/learn/'+slug+'/'+lessonId
  const lesson = read(await db.from('lessons').select('*').eq('id',lessonId).maybeSingle())
  if (!lesson) {
    if (!user) redirect('/login?'+new URLSearchParams({next:path}))
    notFound()
  }
  const version = read(await db.from('course_versions').select('id,title,course_id,language').eq('id',lesson.version_id).maybeSingle())
  if (!version) notFound()
  const course = read(await db.from('courses').select('id,slug,published_version_id,status').eq('id',version.course_id).eq('slug',slug).maybeSingle())
  if (!course) notFound()
  const enrollment = user ? read(await db.from('enrollments').select('*').eq('student_id',user.id).eq('version_id',version.id)
    .in('status',['active','completed']).maybeSingle()) : null
  if (!enrollment && !(lesson.is_preview && course.published_version_id===version.id && course.status!=='archived')) notFound()
  const source = enrollment ? await Promise.all([
    db.from('course_sections').select('id,title').eq('version_id',version.id).order('position'),
    db.from('lessons').select('id,title,section_id,is_preview,is_required').eq('version_id',version.id).order('position'),
    db.from('lesson_progress').select('*').eq('enrollment_id',enrollment.id),
  ]) : null
  const progress = source ? read(source[2])??[] : []
  const completed = new Set(progress.filter(item=>item.completed_at).map(item=>item.lesson_id))
  const ownLessons = source ? read(source[1])??[] : []
  const sections = source ? (read(source[0])??[]).map(section=>({ ...section,lessons:ownLessons.filter(l=>l.section_id===section.id) })) :
    (await publicCourse(slug))?.sections??[]
  const allowed = sections.flatMap<{id:string;is_preview:boolean}>(section=>section.lessons).filter(l=>enrollment||l.is_preview)
  const index = allowed.findIndex(l=>l.id===lesson.id)
  const previous = allowed[index-1]
  const next = allowed[index+1]
  const href = (id:string) => '/learn/'+slug+'/'+id
  const [resourceResult,quizResult] = await Promise.all([
    db.from('lesson_resources').select('*').eq('lesson_id',lesson.id).order('created_at'),
    enrollment&&lesson.lesson_type==='quiz'?db.from('quizzes').select('*').eq('lesson_id',lesson.id).eq('is_published',true).maybeSingle():Promise.resolve(null),
  ])
  const resources = read(resourceResult)??[]
  const caption = resources.find(file=>file.file_type==='text/vtt')
  const quiz = quizResult ? read(quizResult) : null
  const [questions,attempts] = quiz&&enrollment ? await Promise.all([
    db.from('questions').select('id,question_text,question_type,points,question_options(id,option_text,position)').eq('quiz_id',quiz.id).order('position'),
    db.from('quiz_attempts').select('*,quiz_attempt_answers(question_id,awarded_points)').eq('quiz_id',quiz.id).eq('enrollment_id',enrollment.id).order('attempt_number',{ascending:false}),
  ]).then(([questionResult,attemptResult])=>[read(questionResult)??[],read(attemptResult)??[]] as const) : [[],[]] as const
  const latest = attempts[0]
  const required = ownLessons.filter(l=>l.is_required)
  const count = required.filter(l=>completed.has(l.id)).length
  return <section className="container page"><Breadcrumb items={[
    {label:enrollment?'My courses':'Catalogue',href:enrollment?'/student/courses':'/courses'},
    {label:version.title,href:enrollment?'/student/courses/'+course.id:'/courses/'+slug},{label:lesson.title},
  ]} /><Notice search={search} /><div className="learning">
    <article className="panel stack"><div className="inline"><Badge>{lesson.lesson_type}</Badge>{!enrollment&&<Badge>preview</Badge>}
      {completed.has(lesson.id)&&<Badge>completed</Badge>}</div>
      <PageHeading title={lesson.title} subtitle={lesson.description||undefined} />
      {lesson.lesson_type==='video'&&lesson.video_path&&<LessonVideo key={lesson.id} lesson={lesson.id}
        resume={progress.find(item=>item.lesson_id===lesson.id)?.last_position_seconds??0} save={Boolean(enrollment)} caption={caption?.id} language={version.language==='English'?'en':'und'} />}
      {lesson.content&&<p className="prose-copy">{lesson.content}</p>}
      {resources.some(file=>file.file_type!=='text/vtt')&&<div className="stack"><h3>Downloads</h3>{resources.filter(file=>file.file_type!=='text/vtt').map(file=><a href={'/api/media/resource/'+file.id} className="text-link" key={file.id}><Download size={17} /> {file.file_name}</a>)}</div>}
      {quiz&&<section className="stack"><h2>{quiz.title}</h2><p>{quiz.description}</p>
        <p className="muted">{quiz.passing_percentage}% to pass · {Math.max(0,quiz.attempts_allowed-attempts.length)} attempts remaining</p>
        {latest&&<div className="panel stack"><h3>Latest attempt</h3><p>{latest.score} / {latest.maximum_score} points · <Badge>{latest.passed?'passed':'failed'}</Badge></p>
          <ul className="prose-list">{questions.map(q=><li key={q.id}>{q.question_text} · {latest.quiz_attempt_answers.find(a=>a.question_id===q.id)?.awarded_points??0}/{q.points}</li>)}</ul></div>}
        {attempts.length<quiz.attempts_allowed&&!attempts.some(a=>a.passed)&&<form action={submitQuiz} className="stack">
          <input type="hidden" name="slug" value={slug} /><input type="hidden" name="lesson" value={lesson.id} />
          {questions.map(question=><fieldset className="panel stack" key={question.id}><legend className="font-bold">{question.question_text}</legend>
            {question.question_type==='multiple_choice'&&<p className="muted text-sm">Select all that apply.</p>}
            {question.question_options.sort((a,b)=>a.position-b.position).map(option=><label className="check" key={option.id}>
              <input type={question.question_type==='multiple_choice'?'checkbox':'radio'} name={'question:'+question.id} value={option.id} required={question.question_type!=='multiple_choice'} />{option.option_text}
            </label>)}</fieldset>)}<div><Button>Submit quiz</Button></div>
        </form>}
      </section>}
      {enrollment&&lesson.lesson_type!=='quiz'&&!completed.has(lesson.id)&&<form action={completeLesson}>
        <input type="hidden" name="slug" value={slug} /><input type="hidden" name="lesson" value={lesson.id} /><Button><CheckCircle2 size={18} /> Mark as completed</Button>
      </form>}
      {enrollment?.status==='completed'&&<Link className="text-link" href="/student/certificates">View your certificate <ArrowRight size={17} /></Link>}
      <nav className="split" aria-label="Lesson navigation">
        {previous?<ButtonLink href={href(previous.id)} className="secondary"><ArrowLeft size={17} /> Previous lesson</ButtonLink>:<span />}
        {next&&<ButtonLink href={href(next.id)} className="secondary">Next lesson <ArrowRight size={17} /></ButtonLink>}
      </nav>
    </article>
    <aside className="panel stack"><h2>Curriculum</h2>{enrollment?<div><p>{count} of {required.length} required lessons complete</p><progress value={count} max={Math.max(1,required.length)} aria-label="Required lessons completed" /></div>:
      <ButtonLink href={'/courses/'+slug}>View full course</ButtonLink>}
      {sections.map(section=><details key={section.id} open><summary>{section.title}</summary>
        {section.lessons.map(item=>enrollment||item.is_preview?<Link aria-current={item.id===lesson.id?'page':undefined} key={item.id} href={href(item.id)}>
          {completed.has(item.id)?<CheckCircle2 size={16}/>:<FileText size={16}/>} {item.title}</Link>:
          <p className="inline muted p-2" key={item.id}><Lock size={15} /> {item.title}</p>)}</details>)}
    </aside>
  </div></section>
}
