import 'server-only'
import { json,read,type Table } from '@/lib/data'
import { requireRole,requireInstructor } from '@/lib/auth'

export type CourseRow = Pick<Table<'courses'>,'id'|'slug'|'status'|'review_feedback'|'published_version_id'|'updated_at'|'submitted_at'> & {
  title:string; instructor:string; enrollments:number
}
export type StudentCourse = Pick<Table<'enrollments'>,'id'|'course_id'|'version_id'|'status'|'enrolled_at'|'completed_at'> & {
  slug:string; title:string; thumbnail_path:string|null; instructor:string; progress:number; last_activity:string; lesson_id:string|null
}
export type EnrollmentRow = Pick<Table<'enrollments'>,'id'|'course_id'|'status'|'enrolled_at'> & { title:string; full_name:string }
export type Dashboard = {
  users:number; students:number; instructors:number; courses:number; published:number; pending:number; enrollments:number; orders:number
  gross:{currency:string;amount:number}[]; recent:EnrollmentRow[]
}
export const blankDashboard: Dashboard = { users:0,students:0,instructors:0,courses:0,published:0,pending:0,enrollments:0,orders:0,gross:[],recent:[] }

export async function authorCourses(role: 'admin'|'instructor') {
  const { db } = await requireRole(role)
  return json<CourseRow[]>(read(await db.rpc('author_courses',{ p_area:role })),[])
}
export async function dashboardStats(role: 'admin'|'instructor') {
  const { db } = await requireRole(role)
  return json<Dashboard>(read(await db.rpc('dashboard_stats',{ p_kind:role })),blankDashboard)
}
export async function studentCourses() {
  const { db } = await requireRole('student')
  return json<StudentCourse[]>(read(await db.rpc('student_courses')),[])
}
export async function instructorAttempts() {
  const { db,id:actor } = await requireInstructor()
  return read(await db.from('quiz_attempts').select('id,score,maximum_score,passed,attempt_number,submitted_at,quizzes!inner(title,course_versions!inner(courses!course_versions_course_id_fkey!inner(instructor_id)))').eq('quizzes.course_versions.courses.instructor_id',actor).order('submitted_at',{ ascending:false }).limit(50)) ?? []
}
