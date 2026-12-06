import Link from 'next/link'
import { notFound } from 'next/navigation'
import { adminOperation } from '@/actions/admin'
import { refundOrder } from '@/actions/commerce'
import { ConfirmSubmit } from '@/components/confirm-submit'
import { SettingsPanel } from '@/components/profile'
import { CoursesTable } from '@/components/workspace-tables'
import { Badge,Button,Empty,Input,Notice,PageHeading,Pagination,Select,Stat,Table,Tabs,Textarea,param,type Search } from '@/components/ui'
import { requireAdmin } from '@/lib/auth'
import { json,read,type Table as Row } from '@/lib/data'
import { date,money,titleCase } from '@/lib/format'
import { authorCourses,dashboardStats } from '@/lib/workspace-data'

type UserRow = { id:string;full_name:string;email:string|null;roles:string[];created_at:string;last_sign_in_at:string|null;suspended_at:string|null }
function AdminFields({ path,id,operation }: {path:string;id?:string;operation:string}) {
  return <><input type="hidden" name="path" value={path} /><input type="hidden" name="id" value={id||''} /><input type="hidden" name="operation" value={operation} /></>
}
function UserAction({ path,id,operation,label }: {path:string;id:string;operation:string;label:string}) {
  return <form action={adminOperation}><AdminFields path={path} id={id} operation={operation} /><Button className="secondary small">{label}</Button></form>
}
function CategoryForm({ row }: { row?:Row<'categories'> }) {
  return <form className="stack" action={adminOperation}><AdminFields path="/admin/categories" id={row?.id} operation="category-save" />
    <div className="form-grid"><Input label="Category name" name="name" defaultValue={row?.name} required maxLength={80} />
      <Input label="URL slug" name="slug" defaultValue={row?.slug} required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" /></div>
    <Textarea label="Description" name="description" defaultValue={row?.description} maxLength={2000} rows={2} /><div><Button className={row?'secondary small':''}>{row?'Save category':'Create category'}</Button></div>
  </form>
}

export default async function Admin({ params,searchParams }: {params:Promise<{view:string}>;searchParams:Promise<Search>}) {
  const [{view},search,{db}] = await Promise.all([params,searchParams,requireAdmin()])
  const path = '/admin/'+view
  const page = Math.min(10000,Math.max(1,Number.parseInt(param(search,'page'),10)||1))
  const start = (page - 1)*25
  const notice = <Notice search={search} />
  if (view==='settings') return <>{notice}<SettingsPanel admin /></>
  if (view==='courses'||view==='course-approvals') {
    const rows = await authorCourses('admin')
    return <><PageHeading title={view==='courses'?'Courses':'Course approvals'} subtitle={view==='courses'?'Review course content, publication status, and performance.':'Review submitted course revisions.'} />
      {notice}<CoursesTable rows={view==='courses'?rows:rows.filter(c=>c.status==='pending_review')} area="admin" /></>
  }
  if (['users','students','instructors'].includes(view)) {
    const role = view==='students'?'student':view==='instructors'?'instructor':param(search,'role')
    const query = param(search,'q').slice(0,120)
    const result = json(read(await db.rpc('admin_users',{ p_query:query,p_role:role,p_page:page })),{items:[] as UserRow[],total:0})
    return <><PageHeading title={titleCase(view)} subtitle="Find accounts and manage instructor privileges and account access." />{notice}
      <form className="panel inline mb-4" role="search"><Input label="Name or email" name="q" defaultValue={query} maxLength={120} />
        {view==='users'&&<Select label="Role" name="role" defaultValue={role}><option value="">All roles</option><option value="student">Student</option><option value="instructor">Instructor</option><option value="admin">Administrator</option></Select>}
        <Button className="self-end">Search</Button></form>
      {result.items.length ? <Table columns={['Account','Roles','Status','Registered','Last sign-in','Actions']}>{result.items.map(user=><tr key={user.id}>
        <td><strong>{user.full_name}</strong><br />{user.email}<br /><small className="muted">{user.id}</small></td>
        <td>{user.roles.map(role=><Badge key={role}>{role}</Badge>)}</td><td><Badge>{user.suspended_at?'suspended':'active'}</Badge></td><td>{date(user.created_at)}</td><td>{date(user.last_sign_in_at)}</td>
        <td><div className="inline">{user.roles.includes('instructor')?<UserAction path={path} id={user.id} operation="remove-instructor" label="Remove instructor" />:
          <UserAction path={path} id={user.id} operation="grant-instructor" label="Grant instructor" />}
          {user.suspended_at?<UserAction path={path} id={user.id} operation="reactivate" label="Reactivate" />:<UserAction path={path} id={user.id} operation="suspend" label="Suspend" />}</div></td>
      </tr>)}</Table>:<Empty title="No users match your search" />}
      <Pagination path={path} page={page} size={25} total={result.total} filters={{q:query,role}} />
    </>
  }
  if (view==='categories') {
    const rows = read(await db.from('categories').select('*').order('name'))??[]
    return <><PageHeading title="Categories" subtitle="Organize courses in the public catalogue." />{notice}<div className="grid-2">
      <div className="stack">{rows.map(row=><details className="panel setting" key={row.id}><summary>{row.name}</summary><CategoryForm row={row} />
        <form action={adminOperation} className="mt-3"><AdminFields path={path} id={row.id} operation="category-delete" /><ConfirmSubmit label="Delete category" title="Delete this category?" description="Categories assigned to a course cannot be deleted." /></form></details>)}
        {!rows.length&&<Empty title="No categories yet" />}</div>
      <section className="panel stack"><h2>New category</h2><CategoryForm /></section>
    </div></>
  }
  if (view==='orders'||view==='payments') {
    const response = await db.from('orders').select('*,payments(*),order_items(course_title_snapshot)',{ count:'exact' }).order('created_at',{ascending:false}).range(start,start+24)
    const rows = read(response)??[]
    return <><PageHeading title={titleCase(view)} subtitle={view==='payments'?'View Stripe references and request full refunds.':'Review purchases and their fulfillment status.'} /><Tabs label="Commerce" current={path} items={[{label:'Orders',href:'/admin/orders'},{label:'Payments',href:'/admin/payments'}]} />{notice}
      {rows.length?<Table columns={['Order','Courses','Total','Status','Created',view==='payments'?'Payment details':'Buyer']}>{rows.map(order=>{
        const payment = order.payments
        return <tr key={order.id}><td>{order.id}</td><td>{order.order_items.map(item=>item.course_title_snapshot).join(', ')}</td><td>{money(order.total_amount,order.currency)}</td><td><Badge>{order.status}</Badge></td><td>{date(order.created_at)}</td>
          <td>{view==='orders'?order.buyer_id:payment&&<div className="stack min-w-64">
            <p className="break-all">{payment.stripe_payment_intent_id||payment.stripe_checkout_session_id||'No Stripe reference'}</p>
            <p>Paid {date(payment.paid_at)} · Refunded {money(payment.refunded_amount,order.currency)} {payment.refunded_at&&' on '+date(payment.refunded_at)}</p>
            {payment.stripe_refund_id&&<p className="break-all">Refund {payment.stripe_refund_id}</p>}
            {payment.refund_requested_at&&<p>Requested {date(payment.refund_requested_at)}</p>}
            {order.status==='paid'&&payment.stripe_payment_intent_id&&<form action={refundOrder}><input type="hidden" name="order" value={order.id} /><ConfirmSubmit label={payment.refund_requested_at?'Retry full refund':'Request full refund'} title="Request a full refund?" description="Stripe will refund the whole order. Once it confirms the refund, course access and associated certificates will be revoked." /></form>}
          </div>}</td>
        </tr>
      })}</Table>:<Empty title="No orders yet" />}<Pagination path={path} page={page} size={25} total={response.count||0} /></>
  }
  if (view==='reviews') {
    const response = await db.from('course_reviews').select('*',{count:'exact'}).order('created_at',{ascending:false}).range(start,start+24)
    const rows = read(response)??[]
    return <><PageHeading title="Review moderation" />{notice}{rows.length?<Table columns={['Review','Course','Rating','Status','Actions']}>{rows.map(row=><tr key={row.id}>
      <td><p className="prose-copy">{row.review_text}</p><small>{date(row.created_at)} · {row.student_id}</small></td><td>{row.course_id}</td><td>{row.rating}/5</td><td><Badge>{row.hidden?'hidden':'visible'}</Badge></td>
      <td><UserAction path={path} id={row.id} operation={row.hidden?'review-show':'review-hide'} label={row.hidden?'Restore review':'Hide review'} /></td>
    </tr>)}</Table>:<Empty title="No reviews yet" />}<Pagination path={path} page={page} size={25} total={response.count||0} /></>
  }
  if (view==='audit-logs') {
    const response = await db.from('admin_audit_logs').select('*',{count:'exact'}).order('created_at',{ascending:false}).range(start,start+24)
    const rows = read(response)??[]
    return <><PageHeading title="Audit logs" subtitle="Recorded administrator actions." />{notice}
      {rows.length?<Table columns={['Action','Entity','Administrator','Details','Time']}>{rows.map(row=><tr key={row.id}><td>{row.action}</td><td>{row.entity_type}<br />{row.entity_id}</td>
        <td>{row.admin_id}</td><td className="break-all">{JSON.stringify(row.metadata)}</td><td>{date(row.created_at)}</td></tr>)}</Table>:<Empty title="No administrative actions recorded" />}
      <Pagination path={path} page={page} size={25} total={response.count||0} /></>
  }
  if (view==='dashboard'||view==='reports') {
    const [stats,courses,users,payments] = await Promise.all([
      dashboardStats('admin'),authorCourses('admin'),db.rpc('admin_users',{p_page:1}),db.from('orders').select('id,total_amount,currency,status,created_at').order('created_at',{ascending:false}).limit(8),
    ])
    const recentUsers = json(read(users),{items:[] as UserRow[]}).items.slice(0,8)
    const recentOrders = read(payments)??[]
    return <><PageHeading title={view==='dashboard'?'Administration overview':'Platform reports'} />{notice}
      <div className="stats"><Stat label="Registered users" value={stats.users} /><Stat label="Students" value={stats.students} /><Stat label="Instructors" value={stats.instructors} />
        <Stat label="Courses" value={stats.courses} /><Stat label="Published" value={stats.published} /><Stat label="Pending approvals" value={stats.pending} />
        <Stat label="Enrollments" value={stats.enrollments} /><Stat label="Successful orders" value={stats.orders} /><Stat label="Gross payments" value={stats.gross.map(g=>money(g.amount,g.currency)).join(' · ')||'—'} /></div>
      <div className="stack"><section className="stack"><h2>Course performance</h2><CoursesTable rows={courses} area="admin" /></section>
        <div className="grid-2"><section className="stack"><h2>Recent transactions</h2>{recentOrders.length?<Table columns={['Amount','Status','Date']}>
          {recentOrders.map(o=><tr key={o.id}><td>{money(o.total_amount,o.currency)}</td><td><Badge>{o.status}</Badge></td><td>{date(o.created_at)}</td></tr>)}
        </Table>:<Empty title="No transactions yet" />}<Link href="/admin/orders" className="text-link">View all orders</Link></section>
          <section className="stack"><h2>Recent registrations</h2>{recentUsers.length?<Table columns={['Name','Registered']}>
            {recentUsers.map(u=><tr key={u.id}><td>{u.full_name}</td><td>{date(u.created_at)}</td></tr>)}
          </Table>:<Empty title="No registrations yet" />}<Link href="/admin/users" className="text-link">View all users</Link></section></div>
      </div></>
  }
  notFound()
}
