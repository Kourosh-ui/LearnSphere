import { Award } from 'lucide-react'
import { date } from '@/lib/format'

export type CertificateFields = { student_name:string;course_title:string;issued_at:string;certificate_code:string }
export function Certificate({ certificate }: {certificate:CertificateFields}) {
  return <article className="certificate stack">
    <span className="soft-icon mx-auto"><Award size={24} /></span><p className="eyebrow justify-center">LearnSphere</p>
    <h2>Certificate of completion</h2><p className="muted">Presented to</p><p className="recipient">{certificate.student_name}</p>
    <p className="muted">for completing</p><h3>{certificate.course_title}</h3><p>Issued {date(certificate.issued_at)}</p>
    <small className="break-all muted">Verification code {certificate.certificate_code}</small>
  </article>
}
