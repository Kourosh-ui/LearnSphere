'use server'

import { z } from 'zod'
import { field, input, read, UserError, uuid } from '@/lib/data'
import { requireAdmin, requireRole } from '@/lib/auth'
import { appUrl } from '@/lib/config'
import { stripeClient } from '@/lib/stripe'
import { serviceClient } from '@/lib/supabase/admin'
import { act } from './helpers'

export async function addToCart(form: FormData) {
  const slug = z.string().regex(/^[a-z0-9-]+$/).safeParse(field(form,'slug'))
  const path = slug.success ? '/courses/' + slug.data : '/courses'
  return act(path, async () => {
    const { db } = await requireRole('student')
    read(await db.rpc('change_cart', { p_course: input(uuid,field(form,'course')), p_add: true }))
    return '/cart?notice=Course+added+to+your+cart.'
  })
}
export async function removeCartItem(form: FormData) {
  return act('/cart', async () => {
    const { db } = await requireRole('student')
    read(await db.rpc('change_cart', { p_course: input(uuid,field(form,'course')), p_add: false }))
  }, 'Course removed.')
}

export async function checkout() {
  return act('/cart', async () => {
    const { db, id } = await requireRole('student')
    if (!process.env.STRIPE_SECRET_KEY) throw new UserError('Checkout requires Stripe configuration.')
    const stripe = stripeClient()
    const service = serviceClient()
    let orderId = read(await db.rpc('begin_checkout'))
    if (!orderId) throw new UserError('Unable to start checkout.')
    let order = read(await db.from('orders').select('*').eq('id',orderId).eq('buyer_id',id).single())
    let payment = read(await db.from('payments').select('*').eq('order_id',orderId).single())
    if (!order || !payment) throw new UserError('Order could not be found.')
    if (!payment.stripe_checkout_session_id && Date.parse(order.expires_at) + 600_000 < Date.now()) {
      read(await service.rpc('abandon_checkout', { p_order: orderId, p_buyer: id }))
      orderId = read(await db.rpc('begin_checkout'))
      if (!orderId) throw new UserError('Unable to start checkout.')
      order = read(await db.from('orders').select('*').eq('id',orderId).eq('buyer_id',id).single())
      payment = read(await db.from('payments').select('*').eq('order_id',orderId).single())
      if (!order || !payment) throw new UserError('Order could not be found.')
    }
    const existing = payment.stripe_checkout_session_id
    if (existing) {
      const session = await stripe.checkout.sessions.retrieve(existing)
      return session.status === 'open' && session.url ? session.url : '/checkout/success?order=' + order.id
    }
    const items = read(await db.from('order_items').select('*').eq('order_id',order.id)) ?? []
    if (Date.parse(order.expires_at) - Date.now() < 31 * 60_000) {
      // A previously created session is returned by Stripe with the same idempotency key.
      // If no session exists, an expired reservation will be released on the next attempt.
      console.info('Resuming a near-expiry Checkout reservation', { order: order.id })
    }
    const session = await stripe.checkout.sessions.create({
      mode: 'payment', client_reference_id: order.id,
      metadata: { learnsphere_order: order.id },
      payment_intent_data: { metadata: { learnsphere_order: order.id } },
      expires_at: Math.floor(Date.parse(order.expires_at) / 1000),
      success_url: appUrl() + '/checkout/success?order=' + order.id,
      cancel_url: appUrl() + '/checkout/cancelled?order=' + order.id,
      line_items: items.sort((a,b) => a.id.localeCompare(b.id)).map(item => ({
        quantity: 1,
        price_data: { currency: item.currency, unit_amount: item.unit_price_amount, product_data: { name: item.course_title_snapshot } },
      })),
    }, { idempotencyKey: 'learnsphere-checkout-' + order.id })
    read(await service.rpc('bind_checkout', { p_order: order.id, p_session: session.id }))
    return session.url || '/checkout/success?order=' + order.id
  })
}

export async function cancelCheckout(form: FormData) {
  return act('/cart', async () => {
    const { db, id } = await requireRole('student')
    const orderId = input(uuid,field(form,'order'))
    const order = read(await db.from('orders').select('id,status').eq('id',orderId).eq('buyer_id',id).maybeSingle())
    const payment = order && read(await db.from('payments').select('stripe_checkout_session_id').eq('order_id',orderId).maybeSingle())
    if (order?.status !== 'pending' || !payment?.stripe_checkout_session_id) throw new UserError('No open checkout was found.')
    const stripe = stripeClient()
    const session = await stripe.checkout.sessions.retrieve(payment.stripe_checkout_session_id)
    if (session.status === 'open') await stripe.checkout.sessions.expire(session.id)
    else if (session.status !== 'expired') return '/checkout/success?order=' + order.id
  }, 'Checkout closed. The order status will update when Stripe confirms expiry.')
}

export async function refundOrder(form: FormData) {
  return act('/admin/payments', async () => {
    const { db } = await requireAdmin()
    const id = input(uuid,field(form,'order'))
    if (!process.env.STRIPE_SECRET_KEY) throw new UserError('Refunds require Stripe configuration.')
    const intent = read(await db.rpc('request_refund', { p_order: id }))
    if (!intent) throw new UserError('No Stripe payment was found.')
    const refund = await stripeClient().refunds.create({ payment_intent: intent, metadata: { learnsphere_order: id } },
      { idempotencyKey: 'learnsphere-refund-' + id })
    const result = await serviceClient().from('payments').update({ stripe_refund_id: refund.id }).eq('order_id',id)
    read(result)
    if (refund.status === 'failed' || refund.status === 'canceled') throw new UserError('Stripe could not complete the refund. Review the payment in Stripe.')
  }, 'Refund requested. The order will update after Stripe confirms the refund.')
}
