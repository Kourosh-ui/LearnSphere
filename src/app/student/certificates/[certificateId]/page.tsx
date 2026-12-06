import { notFound } from 'next/navigation'
import { Certificate } from '@/components/certificate'
import { PrintButton } from '@/components/print-button'
import { Breadcrumb,ButtonLink,PageHeading } from '@/components/ui'
import { requireRole } from '@/lib/auth'
import { read,uuid } from '@/lib/data'

export default async function CertificatePage({params}:{params:Promise<{certificateId:string}>}) {
  const {db,id}=await requireRole('student')
  const key=uuid.safeParse((await params).certificateId)
  if (!key.success) notFound()
  const entry=read(await db.from('certificates').select('*,enrollments!inner(student_id)').eq('id',key.data).eq('enrollments.student_id',id).maybeSingle())
  if (!entry) notFound()
  return <><Breadcrumb items={[{label:'Certificates',href:'/student/certificates'},{label:entry.course_title}]} /><PageHeading title="Your certificate" />
    <div className="stack max-w-3xl"><Certificate certificate={entry} /><div className="inline"><PrintButton />
      <ButtonLink className="secondary" href={'/verify/'+entry.certificate_code}>Open verification link</ButtonLink></div></div>
  </>
}
