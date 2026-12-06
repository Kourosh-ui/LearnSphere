import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { saveCourse } from '@/actions/author'
import { adminOperation } from '@/actions/admin'
import { requireRole } from '@/lib/auth'
import { json,levels,lessonTypes,read,uuid,type Table as Row } from '@/lib/data'
import { money,titleCase } from '@/lib/format'
import { Badge,Breadcrumb,Button,Input,Notice,PageHeading,Select,Textarea,type Search } from './ui'
import { QuizEditor,type QuizQuestion } from './quiz-editor'
import { UploadForm } from './upload'
import { CourseImage } from './courses'
import { ConfirmSubmit } from './confirm-submit'

function Fields({ course,operation,id }: { course:string;operation:string;id?:string }) {
  return <><input type="hidden" name="course" value={course} /><input type="hidden" name="operation" value={operation} />{id && <input type="hidden" name="id" value={id} />}</>
}
function Move({ course,id,kind,first,last }: { course:string;id:string;kind:'section'|'lesson';first:boolean;last:boolean }) {
  return <form action={saveCourse} className="inline"><Fields course={course} operation={'move-'+kind} id={id} />
    <Button className="secondary small" name="direction" value="up" disabled={first} aria-label={'Move '+kind+' up'}><ArrowUp size={15} /></Button>
    <Button className="secondary small" name="direction" value="down" disabled={last} aria-label={'Move '+kind+' down'}><ArrowDown size={15} /></Button>
  </form>
}
function Remove({ course,id,kind }: { course:string;id:string;kind:'section'|'lesson'|'resource' }) {
  return <form action={saveCourse}><Fields course={course} operation={'delete-'+kind} id={id} />
    <ConfirmSubmit label={'Remove '+kind} title={'Remove this '+kind+'?'} description="This removes the item from the current draft." /></form>
}
function LessonForm({ course,section,lesson }: { course:string;section:string;lesson?:Row<'lessons'> }) {
  return <form action={saveCourse} className="stack"><Fields course={course} operation="lesson" id={lesson?.id} />
    <input type="hidden" name="section_id" value={section} />
    <div className="form-grid"><Input label="Lesson title" name="title" maxLength={160} defaultValue={lesson?.title} required />
      <Select label="Lesson type" name="lesson_type" defaultValue={lesson?.lesson_type||'text'}>{lessonTypes.map(type=><option value={type} key={type}>{titleCase(type)}</option>)}</Select>
    </div>
    <Input label="Summary" name="description" defaultValue={lesson?.description} maxLength={2000} />
    <Textarea label="Lesson text or instructions" name="content" defaultValue={lesson?.content} maxLength={30000} />
    <Input label="Duration in seconds" name="duration_seconds" type="number" min={0} max={86400} defaultValue={lesson?.duration_seconds||0} required />
    <div className="inline"><label className="check"><input name="is_required" type="checkbox" defaultChecked={lesson?.is_required??true} /> Required for completion</label>
      <label className="check"><input name="is_preview" type="checkbox" defaultChecked={lesson?.is_preview||false} /> Public preview</label></div>
    <div><Button className="small">{lesson?'Save lesson':'Add lesson'}</Button></div>
  </form>
}

export async function CourseEditor({ id,area,search }: { id:string;area:'instructor'|'admin';search:Search }) {
  const user = await requireRole(area)
  const { db } = user
  if (!uuid.safeParse(id).success) notFound()
  const draft = json<{course:Row<'courses'>;version:Row<'course_versions'>}|null>(read(await db.rpc('author_course',{ p_course:id })),null)
  if (!draft || (area==='instructor' && draft.course.instructor_id!==user.id)) notFound()
  const { course,version } = draft
  const canEdit = area==='instructor'&&['draft','rejected'].includes(course.status)
  const [s,l,k,q,resources] = await Promise.all([
    db.from('course_sections').select('*').eq('version_id',version.id).order('position'),
    db.from('lessons').select('*').eq('version_id',version.id).order('position'),
    db.from('categories').select('*').order('name'),
    db.from('quizzes').select('*').eq('version_id',version.id),
    db.from('lesson_resources').select('*,lessons!inner(version_id)').eq('lessons.version_id',version.id),
  ])
  const sections = read(s)??[], lessons = read(l)??[], cats = read(k)??[], quizzes=read(q)??[], files=read(resources)??[]
  const quizIds = quizzes.map(quiz=>quiz.id)
  const questions = quizIds.length ? read(await db.from('questions').select('*,question_options(*),question_answer_keys(correct_option_ids)').in('quiz_id',quizIds).order('position'))??[] : []
  const coursePath = '/admin/courses/' + id
  return <><Breadcrumb items={[{ label:'Courses',href:'/'+area+'/courses' },{ label:version.title }]} />
    <PageHeading title={version.title} action={<Badge>{course.status}</Badge>} /><Notice search={search} />
    {course.review_feedback && <p className="notice notice-error">Review feedback · {course.review_feedback}</p>}
    {area==='admin' && <div className="panel stack mb-4"><h2>Review actions</h2>{course.status==='pending_review' && <>
      <form action={adminOperation}><input type="hidden" name="path" value={coursePath} /><input type="hidden" name="id" value={id} /><input type="hidden" name="operation" value="approve" /><Button>Approve and publish</Button></form>
      <form action={adminOperation} className="stack"><input type="hidden" name="path" value={coursePath} /><input type="hidden" name="id" value={id} /><input type="hidden" name="operation" value="reject" />
        <Textarea name="feedback" label="Revision feedback" required maxLength={2000} /><div><Button className="danger">Reject course</Button></div></form>
    </>}{course.status!=='archived' && <form action={adminOperation}><input type="hidden" name="path" value={coursePath} /><input type="hidden" name="id" value={id} /><input type="hidden" name="operation" value="archive" /><ConfirmSubmit label="Archive course" title="Archive this course?" description="It will be removed from the catalogue. Enrolled students will retain access." /></form>}</div>}
    {area==='instructor'&&course.status==='published'&&<form action={saveCourse} className="panel split mb-4"><Fields course={id} operation="revise" /><p>Create a draft to revise this published course.</p><Button>Start revision</Button></form>}
    <div className="grid-2">
      <section className="panel stack"><h2>Course details</h2>
        {canEdit ? <form action={saveCourse} className="stack"><Fields course={id} operation="details" />
          <Input label="Course title" name="title" defaultValue={version.title} maxLength={160} required />
          <Textarea label="Description" name="description" defaultValue={version.description} maxLength={12000} />
          <div className="form-grid"><Select label="Category" name="category_id" defaultValue={version.category_id||''}><option value="">Choose a category</option>{cats.map(cat=><option value={cat.id} key={cat.id}>{cat.name}</option>)}</Select>
            <Select label="Difficulty" name="difficulty_level" defaultValue={version.difficulty_level}>{levels.map(level=><option value={level} key={level}>{titleCase(level)}</option>)}</Select>
            <Input label="Language" name="language" defaultValue={version.language} maxLength={60} required />
            <Input label={'Price in minor units ('+version.currency.toUpperCase()+')'} name="price_amount" type="number" min={100} max={1000000} defaultValue={version.price_amount} required />
          </div><Textarea label="Learning outcomes, one per line" name="learning_outcomes" defaultValue={version.learning_outcomes.join('\n')} />
          <Textarea label="Requirements, one per line" name="requirements" defaultValue={version.requirements.join('\n')} />
          <div><Button>Save details</Button></div>
        </form> : <><p className="prose-copy">{version.description}</p><p>{version.language} · {titleCase(version.difficulty_level)} · {money(version.price_amount,version.currency)}</p><p>{cats.find(cat=>cat.id===version.category_id)?.name}</p>
          {!!version.learning_outcomes.length&&<ul className="prose-list">{version.learning_outcomes.map((text,i)=><li key={i}>{text}</li>)}</ul>}
          {!!version.requirements.length&&<ul className="prose-list">{version.requirements.map((text,i)=><li key={i}>{text}</li>)}</ul>}</>}
      </section>
      <aside className="panel stack"><h2>Course thumbnail</h2>{version.thumbnail_path ? <CourseImage path={version.thumbnail_path} id={version.id} type="version-thumbnail" /> : <p className="muted">No thumbnail uploaded.</p>}
        {canEdit&&<UploadForm course={id} bucket="course-thumbnails" label="Choose thumbnail" />}
        {course.published_version_id&&course.status!=='archived'&&<Link href={'/courses/'+course.slug} className="text-link">View published course</Link>}
      </aside>
    </div>
    <section className="panel stack mt-4"><h2>Curriculum</h2>
      {sections.map((section,i) => {
        const items = lessons.filter(lesson=>lesson.section_id===section.id)
        return <details className="setting" key={section.id} open><summary>{section.title}</summary>
          <div className="stack">{canEdit&&<>
            <div className="inline"><Move kind="section" course={id} id={section.id} first={i===0} last={i===sections.length-1} /><Remove kind="section" course={id} id={section.id} /></div>
            <form action={saveCourse} className="form-grid"><Fields course={id} operation="section" id={section.id} />
              <Input label="Section title" name="title" defaultValue={section.title} required maxLength={160} />
              <Input label="Section summary" name="description" defaultValue={section.description} maxLength={2000} /><div><Button className="secondary small">Save section</Button></div></form>
          </>}
          {!canEdit&&section.description&&<p>{section.description}</p>}
          {items.map((lesson,j)=>{
            const quiz = quizzes.find(value=>value.lesson_id===lesson.id)
            const quizQuestions = questions.filter(question=>question.quiz_id===quiz?.id).map((question):QuizQuestion=>({
              question_type:question.question_type,question_text:question.question_text,points:question.points,
              options:question.question_options.sort((a,b)=>a.position-b.position).map(option=>({ text:option.option_text,correct:question.question_answer_keys?.correct_option_ids.includes(option.id)??false })),
            }))
            return <details className="setting" key={lesson.id}><summary>{lesson.title} · {titleCase(lesson.lesson_type)}</summary><div className="stack">
              {canEdit?<><div className="inline"><Move kind="lesson" course={id} id={lesson.id} first={j===0} last={j===items.length-1} /><Remove kind="lesson" course={id} id={lesson.id} /></div>
                <LessonForm course={id} section={section.id} lesson={lesson} /></>:<><p>{lesson.description}</p><p className="prose-copy">{lesson.content}</p><p>{lesson.is_preview?'Public preview · ':''}{lesson.is_required?'Required':'Optional'}</p></>}
              {lesson.lesson_type==='video'&&<>{lesson.video_path&&<video src={'/api/media/video/'+lesson.id} controls preload="metadata" className="max-w-full rounded-lg"><track kind="captions" /></video>}
                {canEdit&&<UploadForm course={id} lesson={lesson.id} bucket="course-videos" label="Choose video file" />}</>}
              {files.filter(file=>file.lesson_id===lesson.id).map(file=><div key={file.id} className="split"><a className="text-link" href={'/api/media/resource/'+file.id}>{file.file_name}</a>
                {canEdit&&<Remove course={id} id={file.id} kind="resource" />}</div>)}
              {canEdit&&<UploadForm course={id} lesson={lesson.id} bucket="lesson-resources" label="Choose lesson resource" />}
              {lesson.lesson_type==='quiz'&&(canEdit?<details className="setting"><summary>Edit quiz and answer key</summary>
                <QuizEditor course={id} lesson={lesson.id} title={quiz?.title||lesson.title} description={quiz?.description} initial={quizQuestions}
                  passing={quiz?.passing_percentage} attempts={quiz?.attempts_allowed} final={quiz?.is_final_assessment} /></details>:
                <div className="stack"><h4>{quiz?.title||'Quiz'}</h4>{quizQuestions.map((question,index)=><div key={index}><strong>{question.question_text}</strong>
                  <ul className="prose-list">{question.options.map((option,k)=><li key={k}>{option.text}{option.correct?' (correct)':''}</li>)}</ul></div>)}</div>)}
            </div></details>
          })}
          {canEdit&&<details className="setting"><summary>Add lesson</summary><LessonForm course={id} section={section.id} /></details>}</div>
        </details>
      })}
      {canEdit&&<form action={saveCourse} className="form-grid"><Fields course={id} operation="section" /><Input label="New section title" name="title" maxLength={160} required />
        <Input label="Section summary" name="description" maxLength={2000} /><div><Button className="secondary">Add section</Button></div></form>}
      {!sections.length&&!canEdit&&<p className="muted">No sections.</p>}
    </section>
    {canEdit&&<form action={saveCourse} className="mt-4"><Fields course={id} operation="submit" /><Button>Submit for review</Button></form>}
  </>
}
