import { randomUUID } from 'node:crypto'
import { readFileSync,readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { afterAll,beforeAll,describe,expect,it } from 'vitest'

const db = new PGlite()
const admin = randomUUID()
const author = randomUUID()
const other = randomUUID()
const learner = randomUUID()
const stranger = randomUUID()
let category:string
type Actor = { role:'authenticated'|'anon'|'service_role';id?:string }
const as = (id:string):Actor=>({role:'authenticated',id})
const anonymous:Actor={role:'anon'}
const service:Actor={role:'service_role'}

async function sql<T extends Record<string,unknown>>(statement:string,parameters:unknown[]=[],actor?:Actor) {
  if (!actor) return (await db.query<T>(statement,parameters)).rows
  await db.exec('set role '+actor.role)
  try {
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[actor.id??''])
    return (await db.query<T>(statement,parameters)).rows
  } finally {
    await db.exec('reset role')
    await db.query("select set_config('request.jwt.claim.sub','',false)")
  }
}

async function rpc<T=unknown>(actor:Actor,name:string,...args:unknown[]) {
  const placeholders=args.map((_,i)=>'$'+(i+1)).join(',')
  const [row]=await sql<{value:T}>('select public.'+name+'('+placeholders+') as value',args,actor)
  return row.value
}

const save=(id:string,op:string,data:unknown={})=>rpc<string>(as(author),'save_course',id,op,JSON.stringify(data))
const item=(section:string,title:string,lesson_type:string,is_preview=false)=>({
  section_id:section,title,lesson_type,description:'A practical lesson',content:'Follow the worked examples.',
  duration_seconds:lesson_type==='video'?600:0,is_preview,is_required:true,
})
async function published(title:string) {
  const course=await rpc<string>(as(author),'create_course',title,'usd')
  await save(course,'details',{
    title, description:'Practice using the ideas presented in this course.',category_id:category,
    difficulty_level:'beginner',language:'English',price_amount:3900,learning_outcomes:['Explain the example'],requirements:[],
  })
  const section=await save(course,'section',{title:'Foundations'})
  const intro=await save(course,'lesson',item(section,'Introduction','text',true))
  const video=await save(course,'lesson',item(section,'A protected video','video'))
  const quizLesson=await save(course,'lesson',item(section,'Apply your knowledge','quiz'))
  const draft=await rpc<{version:{id:string}}>(as(author),'author_course',course)
  const path=author+'/'+course+'/'+draft.version.id+'/'+randomUUID()+'.mp4'
  await sql("insert into storage.objects(bucket_id,name,metadata) values('course-videos',$1,'{\"mimetype\":\"video/mp4\",\"size\":200}')",[path])
  await expect(rpc(as(learner),'attach_media',author,course,draft.version.id,video,'course-videos',path,'Demo.mp4','video/mp4',200)).rejects.toThrow(/permission denied/)
  await rpc(service,'attach_media',author,course,draft.version.id,video,'course-videos',path,'Demo.mp4','video/mp4',200)
  const resourcePath=author+'/'+course+'/'+draft.version.id+'/'+randomUUID()+'.txt'
  await sql("insert into storage.objects(bucket_id,name,metadata) values('lesson-resources',$1,'{\"mimetype\":\"text/plain\",\"size\":100}')",[resourcePath])
  await rpc(service,'attach_media',author,course,draft.version.id,video,'lesson-resources',resourcePath,'Reference notes.txt','text/plain',100)
  await save(course,'quiz',{
    lesson_id:quizLesson,title:'Final assessment',passing_percentage:60,attempts_allowed:2,is_final_assessment:true,
    questions:[
      { question_text:'Pick the available choice.',question_type:'single_choice',points:2,options:[{text:'Correct A',correct:true},{text:'Incorrect A',correct:false}] },
      { question_text:'Choose every applicable answer.',question_type:'multiple_choice',points:2,options:[{text:'Correct B',correct:true},{text:'Correct C',correct:true},{text:'Incorrect B',correct:false}] },
      { question_text:'Choose true.',question_type:'true_false',points:1,options:[{text:'True',correct:true},{text:'False',correct:false}] },
    ],
  })
  await save(course,'move-lesson',{id:video,direction:'up'})
  await save(course,'submit')
  await rpc(as(admin),'admin_operation','approve',course,'{}')
  const [row]=await sql<{slug:string}>('select slug from public.courses where id=$1',[course])
  const [quiz]=await sql<{id:string}>('select id from public.quizzes where lesson_id=$1',[quizLesson])
  return {course,section,intro,video,quiz:quiz.id,version:draft.version.id,slug:row.slug,asset:path}
}

async function startOrder(student:string,course:string) {
  await rpc(as(student),'change_cart',course,true)
  const order=await rpc<string>(as(student),'begin_checkout')
  const stripeId=order.replaceAll('-','')
  return {order,session:'cs_'+stripeId,intent:'pi_'+stripeId}
}
type StripeIds = { order:string;session:string;intent:string }
function webhook(ids:StripeIds,type:string,state:string,event:string,amount=3900,refund:number|null=null) {
  return rpc(service,'stripe_event','evt_'+event,type,state,ids.order,ids.session,ids.intent,amount,'usd',refund)
}

beforeAll(async()=>{
  await db.exec(readFileSync(new URL('./bootstrap.sql',import.meta.url),'utf8'))
  const migrations=new URL('../../supabase/migrations/',import.meta.url)
  for(const file of readdirSync(migrations).sort()) await db.exec(readFileSync(new URL(file,migrations),'utf8'))
  for(const id of [admin,author,other,learner,stranger]) {
    await sql("insert into auth.users(id,email,raw_user_meta_data) values($1,$2,jsonb_build_object('full_name',$3::text,'role','admin'))",
      [id,id+'@example.test','Test learner '+id.slice(0,4)])
  }
  await sql("insert into public.user_roles(user_id,role) values($1,'admin')",[admin])
  await rpc(as(admin),'admin_operation','grant-instructor',author,'{}')
  await rpc(as(admin),'admin_operation','grant-instructor',other,'{}')
  await db.exec(readFileSync(new URL('../../supabase/seed.sql',import.meta.url),'utf8'))
  const [row]=await sql<{id:string}>("select id from public.categories where slug='development'")
  category=row.id
})
afterAll(async()=>{ await db.close() })

describe('LearnSphere PostgreSQL workflows',()=>{
  it('defaults registration to student and protects account and admin operations',async()=>{
    expect(await sql('select role from public.user_roles where user_id=$1',[learner],as(learner))).toEqual([{role:'student'}])
    expect(await sql('select id from public.profiles where id=$1',[learner],as(stranger))).toHaveLength(0)
    await expect(sql("insert into public.user_roles(user_id,role) values($1,'admin')",[learner],as(learner))).rejects.toThrow(/permission denied/)
    await expect(rpc(as(learner),'admin_operation','grant-instructor',learner,'{}')).rejects.toThrow('Access denied')
    await expect(rpc(as(admin),'admin_operation','suspend',admin,'{}')).rejects.toThrow('final active administrator')
    await rpc(as(admin),'admin_operation','suspend',stranger,'{}')
    await expect(rpc(as(stranger),'begin_checkout')).rejects.toThrow('Sign in')
    await rpc(as(admin),'admin_operation','reactivate',stranger,'{}')
    expect(await sql('select id from public.admin_audit_logs',[],as(learner))).toHaveLength(0)
    expect((await sql('select id from public.admin_audit_logs',[],as(admin))).length).toBeGreaterThan(0)
  })

  it('enforces ownership, workflow, rejection feedback, and public preview boundaries',async()=>{
    const course=await rpc<string>(as(author),'create_course','Unsubmitted course','usd')
    expect(await rpc(as(other),'author_course',course)).toBeNull()
    await expect(rpc(as(other),'save_course',course,'section','{"title":"Other instructor"}')).rejects.toThrow('Access denied')
    await expect(save(course,'submit')).rejects.toThrow('before submitting')
    await expect(rpc(as(admin),'admin_operation','approve',course,'{}')).rejects.toThrow('not pending')
    const content=await published('Public preview boundaries')
    expect(await sql('select id from public.lessons where id in ($1,$2)',[content.intro,content.video],anonymous)).toEqual([{id:content.intro}])
    expect(await sql('select id from public.lesson_resources where lesson_id=$1',[content.video],as(stranger))).toHaveLength(0)
    expect(await sql('select question_id from public.question_answer_keys',[],as(other))).toHaveLength(0)
    expect((await sql('select question_id from public.question_answer_keys',[],as(author))).length).toBeGreaterThan(0)
    expect(await rpc(anonymous,'course_public',content.slug)).toMatchObject({id:content.course})
    await save(content.course,'revise')
    await save(content.course,'submit')
    await rpc(as(admin),'admin_operation','reject',content.course,'{"feedback":"Clarify the final assignment."}')
    expect(await rpc(as(author),'author_course',content.course)).toMatchObject({course:{status:'rejected',review_feedback:'Clarify the final assignment.'}})
    expect(await rpc(anonymous,'course_public',content.slug)).toMatchObject({version:{id:content.version}})
  })

  it('fulfills only verified paid orders, grades assessments, issues one certificate, and revokes access on full refund',async()=>{
    const content=await published('Payment and learning workflow')
    const ids=await startOrder(learner,content.course)
    expect(await rpc(as(learner),'begin_checkout')).toBe(ids.order)
    expect(await sql('select id from public.orders where id=$1',[ids.order],as(stranger))).toHaveLength(0)
    expect(await sql('select id from public.enrollments where course_id=$1',[content.course],as(learner))).toHaveLength(0)
    await expect(rpc(as(learner),'stripe_event','evt_fake','checkout.session.completed','paid',ids.order,ids.session,ids.intent,3900,'usd',null)).rejects.toThrow(/permission denied/)
    await webhook(ids,'checkout.session.completed','waiting','waiting')
    expect(await sql('select status from public.orders where id=$1',[ids.order],as(learner))).toEqual([{status:'pending'}])
    await expect(webhook(ids,'checkout.session.async_payment_succeeded','paid','retry',1)).rejects.toThrow('could not be verified')
    await webhook(ids,'checkout.session.async_payment_succeeded','paid','retry')
    await webhook(ids,'checkout.session.async_payment_succeeded','paid','retry')
    await webhook(ids,'checkout.session.completed','paid','distinct')
    const enrolled=await sql<{id:string}>('select id from public.enrollments where course_id=$1',[content.course],as(learner))
    expect(enrolled).toHaveLength(1)
    expect(await sql('select id from public.cart_items where course_id=$1',[content.course],as(learner))).toHaveLength(0)
    await expect(rpc(as(learner),'change_cart',content.course,true)).rejects.toThrow('already own')
    expect(await sql('select id from public.lessons where id=$1',[content.video],as(learner))).toHaveLength(1)
    expect(await sql('select id from public.lesson_resources where lesson_id=$1',[content.video],as(learner))).toHaveLength(1)
    expect(await sql('select id from public.questions where quiz_id=$1',[content.quiz],as(learner))).toHaveLength(3)
    expect(await sql('select question_id from public.question_answer_keys',[],as(learner))).toHaveLength(0)
    await expect(rpc(as(stranger),'save_progress',content.video,35,false)).rejects.toThrow('active enrollment')
    await rpc(as(learner),'save_progress',content.video,35,false)
    await rpc(as(learner),'save_progress',content.video,null,true)
    await rpc(as(learner),'save_progress',content.intro,null,true)
    expect(await sql('select last_position_seconds from public.lesson_progress where lesson_id=$1',[content.video],as(learner))).toEqual([{last_position_seconds:35}])
    expect(await sql('select id from public.certificates',[],as(learner))).toHaveLength(0)
    expect(await rpc(as(learner),'submit_quiz',content.quiz,'{}')).toMatchObject({score:0,passed:false,attempt:1})
    const keys=await sql<{question_id:string;correct_option_ids:string[]}>(
      'select k.question_id,k.correct_option_ids from public.question_answer_keys k join public.questions q on q.id=k.question_id where q.quiz_id=$1',[content.quiz],as(author))
    const answers=JSON.stringify(Object.fromEntries(keys.map(k=>[k.question_id,k.correct_option_ids])))
    expect(await rpc(as(learner),'submit_quiz',content.quiz,answers)).toMatchObject({score:5,passed:true,attempt:2})
    await expect(rpc(as(learner),'submit_quiz',content.quiz,answers)).rejects.toThrow('No attempts remaining')
    await rpc(as(learner),'save_progress',content.intro,null,true)
    const certificates=await sql<{certificate_code:string}>('select certificate_code from public.certificates',[],as(learner))
    expect(certificates).toHaveLength(1)
    const code=certificates[0].certificate_code
    expect(await rpc(anonymous,'verify_certificate',code)).toMatchObject({course_title:'Payment and learning workflow'})
    await rpc(as(learner),'write_review',content.course,5,'Practical and clear.')
    await expect(rpc(as(stranger),'write_review',content.course,1,'Unauthorized')).rejects.toThrow('active enrollment')
    await save(content.course,'revise')
    expect(await rpc(anonymous,'course_public',content.slug)).toMatchObject({version:{id:content.version}})
    await save(content.course,'submit')
    await rpc(as(admin),'admin_operation','approve',content.course,'{}')
    expect(await rpc(anonymous,'course_public',content.slug)).not.toMatchObject({version:{id:content.version}})
    expect(await sql('select id from public.lessons where id=$1',[content.video],as(learner))).toHaveLength(1)
    expect(await rpc(as(admin),'request_refund',ids.order)).toBe(ids.intent)
    await webhook(ids,'charge.refunded','refunded','partial',3900,1000)
    expect(await sql('select status from public.orders where id=$1',[ids.order],as(learner))).toEqual([{status:'partially_refunded'}])
    await webhook(ids,'charge.refunded','refunded','refund',3900,3900)
    expect(await sql('select status from public.enrollments where course_id=$1',[content.course],as(learner))).toEqual([{status:'revoked'}])
    expect(await sql('select id from public.lessons where id=$1',[content.video],as(learner))).toHaveLength(0)
    expect(await rpc(anonymous,'verify_certificate',code)).toBeNull()
    await expect(startOrder(learner,content.course)).resolves.toHaveProperty('order')
  })

  it('allows retry after failed or expired checkout without enrolling the buyer',async()=>{
    const content=await published('Checkout retries')
    const failed=await startOrder(stranger,content.course)
    await webhook(failed,'checkout.session.async_payment_failed','failed','failed')
    const expired=await startOrder(stranger,content.course)
    expect(expired.order).not.toBe(failed.order)
    await webhook(expired,'checkout.session.expired','cancelled','expired')
    expect((await startOrder(stranger,content.course)).order).not.toBe(expired.order)
    expect(await sql('select id from public.enrollments where course_id=$1',[content.course],as(stranger))).toHaveLength(0)
  })

  it('seeds development data only for an explicitly selected instructor',async()=>{
    const seed=readFileSync(new URL('../../supabase/seed.sql',import.meta.url),'utf8')
    await sql("select set_config('learnsphere.seed.instructor',$1,false),set_config('learnsphere.seed.student',$2,false)",[author,stranger])
    await db.exec(seed)
    await db.exec(seed)
    const results=await rpc<{total:number;items:{title:string}[]}>(anonymous,'catalogue','SQL Field Notes','data-science','beginner','under-50','popular',1,9)
    expect(results.total).toBe(1)
    expect(results.items[0].title).toBe('SQL Field Notes')
  })
})
