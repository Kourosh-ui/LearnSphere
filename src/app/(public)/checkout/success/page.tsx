import { notFound } from 'next/navigation'
import { Badge, Button, ButtonLink, PageHeading, param, type Search } from '@/components/ui'
import { requireUser } from '@/lib/auth'
import { read,uuid } from '@/lib/data'
import { money } from '@/lib/format'

export default async function Confirmation({ searchParams }: { searchParams: Promise<Search> }) {
  const orderId = uuid.safeParse(param(await searchParams, 'order'))
  if (!orderId.success) notFound()
  const path = '/checkout/success?order=' + orderId.data
  const { db,id } = await requireUser(path)
  const order = read(await db.from('orders').select('*').eq('id',orderId.data).eq('buyer_id',id).maybeSingle())
  if (!order) notFound()
  const items = read(await db.from('order_items').select('*').eq('order_id',order.id)) ?? []
  return <section className="container page"><PageHeading title="Order confirmation" /><div className="panel stack max-w-2xl">
    <div className="split"><h2>{money(order.total_amount,order.currency)}</h2><Badge>{order.status}</Badge></div>
    <p className="muted">Order {order.id}</p>
    <ul className="prose-list">{items.map(item => <li key={item.id}>{item.course_title_snapshot}</li>)}</ul>
    {order.status === 'pending' ? <><p>We’re waiting for Stripe to confirm your payment. Check back shortly.</p><form action="/checkout/success"><input type="hidden" name="order" value={order.id} /><Button className="secondary">Check status</Button></form></> :
      <div><ButtonLink href={order.status === 'paid' ? '/student/courses' : '/student/orders'}>{order.status === 'paid' ? 'Go to my courses' : 'View orders'}</ButtonLink></div>}
  </div></section>
}
