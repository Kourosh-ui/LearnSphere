import Link from 'next/link'
import { ArrowRight, ShoppingBag } from 'lucide-react'
import { Button, ButtonLink, Empty, Notice, PageHeading, type Search } from '@/components/ui'
import { requireUser } from '@/lib/auth'
import { read } from '@/lib/data'
import { money } from '@/lib/format'
import { checkout, removeCartItem } from '@/actions/commerce'

export default async function Cart({ searchParams }: { searchParams: Promise<Search> }) {
  const { db,id } = await requireUser('/cart')
  const [itemsResult,pendingResult,search] = await Promise.all([
    db.from('cart_items').select('course_id'),
    db.from('orders').select('id').eq('buyer_id',id).eq('status','pending').limit(1).maybeSingle(),
    searchParams,
  ])
  const items = read(itemsResult) ?? []
  const pending = read(pendingResult)
  const courses = items.length ? read(await db.from('courses').select('id,slug,published_version_id,status').in('id',items.map(i=>i.course_id))) ?? [] : []
  const versions = courses.flatMap(c=>c.published_version_id ? [c.published_version_id] : [])
  const published = versions.length ? read(await db.from('course_versions').select('id,title,price_amount,currency').in('id',versions)) ?? [] : []
  const rows = items.map(item => {
    const course = courses.find(value=>value.id===item.course_id && value.status!=='archived')
    return { ...item, course, version: published.find(value=>value.id===course?.published_version_id) }
  })
  const totals = new Map<string,number>()
  for (const { version } of rows) if (version) totals.set(version.currency,(totals.get(version.currency) || 0) + version.price_amount)
  return <section className="container page"><PageHeading title="Your cart" /><Notice search={search} />
    {pending && <div className="notice">You have a checkout in progress. <Link href={'/checkout/cancelled?order='+pending.id} className="text-link">Manage checkout</Link></div>}
    {rows.length || pending ? <div className="grid-2"><div className="stack">{rows.map(row => <div className="panel split" key={row.course_id}>
      <div><h3>{row.version && row.course ? <Link href={'/courses/'+row.course.slug}>{row.version.title}</Link> : 'Unavailable course'}</h3>
        {row.version && <p>{money(row.version.price_amount,row.version.currency)}</p>}</div>
      <form action={removeCartItem}><input type="hidden" name="course" value={row.course_id} /><Button className="secondary small">Remove</Button></form>
    </div>)}</div><aside className="panel stack"><h2>Order summary</h2>
      {[...totals].map(([currency,total]) => <div key={currency}><div className="split"><span>Subtotal</span>{money(total,currency)}</div><div className="split"><strong>Total</strong><strong>{money(total,currency)}</strong></div></div>)}
      {totals.size > 1 && <p>Select courses with the same currency to check out together.</p>}
      <form action={checkout}><Button className="w-full" disabled={!pending && (totals.size !== 1 || rows.some(row => !row.version))}>{pending ? 'Resume checkout' : 'Continue to checkout'} <ArrowRight size={17} /></Button></form>
    </aside></div> : <Empty title="Your cart is empty"><ShoppingBag size={19} /><ButtonLink href="/courses">Explore courses</ButtonLink></Empty>}
  </section>
}
