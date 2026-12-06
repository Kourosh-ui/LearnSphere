import { notFound } from 'next/navigation'
import { cancelCheckout,checkout } from '@/actions/commerce'
import { Badge, Button, ButtonLink, PageHeading, param, type Search } from '@/components/ui'
import { requireUser } from '@/lib/auth'
import { read,uuid } from '@/lib/data'

export default async function Cancelled({ searchParams }: { searchParams: Promise<Search> }) {
  const orderId = uuid.safeParse(param(await searchParams,'order'))
  if (!orderId.success) notFound()
  const { db,id } = await requireUser('/checkout/cancelled?order=' + orderId.data)
  const order = read(await db.from('orders').select('id,status').eq('id',orderId.data).eq('buyer_id',id).maybeSingle())
  if (!order) notFound()
  return <section className="container page"><PageHeading title="Manage checkout" /><div className="panel stack max-w-xl">
    <p>Current order status <Badge>{order.status}</Badge></p>
    <div className="inline">{order.status === 'pending' && <>
      <form action={checkout}><Button>Resume checkout</Button></form>
      <form action={cancelCheckout}><input type="hidden" name="order" value={order.id} /><Button className="danger">Close checkout</Button></form>
    </>}<ButtonLink className="secondary" href="/cart">Back to cart</ButtonLink></div>
  </div></section>
}
