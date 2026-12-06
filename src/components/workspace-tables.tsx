import Link from 'next/link'
import { Badge, Empty, Table } from './ui'
import { date } from '@/lib/format'
import type { CourseRow, EnrollmentRow } from '@/lib/workspace-data'

export function CoursesTable({ rows,area }: { rows:CourseRow[]; area:'instructor'|'admin' }) {
  if (!rows.length) return <Empty title="No courses to display" />
  return <Table columns={['Course','Instructor','Status','Enrollments','Updated','Action']}>
    {rows.map(row => <tr key={row.id}><td><strong>{row.title}</strong></td><td>{row.instructor}</td><td><Badge>{row.status}</Badge></td><td>{row.enrollments}</td><td>{date(row.updated_at)}</td>
      <td><Link className="text-link" href={'/'+area+'/courses/'+row.id+(area==='instructor'?'/edit':'')}>{area==='instructor'?'Open editor':'Review'}</Link></td></tr>)}
  </Table>
}
export function EnrollmentsTable({ rows }: { rows:EnrollmentRow[] }) {
  if (!rows.length) return <Empty title="No enrollments yet" />
  return <Table columns={['Student','Course','Status','Enrolled']}>{rows.map(row => <tr key={row.id}>
    <td>{row.full_name}</td><td>{row.title}</td><td><Badge>{row.status}</Badge></td><td>{date(row.enrolled_at)}</td>
  </tr>)}</Table>
}
