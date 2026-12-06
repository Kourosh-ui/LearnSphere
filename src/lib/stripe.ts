import Stripe from 'stripe'

export function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key || !/^(sk|rk)_(test|live)_/.test(key)) throw new Error('Stripe secret key is missing or invalid')
  return new Stripe(key, { maxNetworkRetries: 2 })
}

export function eventOperation(event: Stripe.Event) {
  const base = { p_event: event.id, p_type: event.type }
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired': {
      const session = event.data.object
      const order = session.metadata?.learnsphere_order
      if (!order) return { ...base, p_state: 'ignore' }
      if (session.mode !== 'payment' || session.client_reference_id !== order) throw new Error('Invalid checkout binding')
      const states = {
        'checkout.session.completed': session.payment_status === 'paid' ? 'paid' : 'waiting',
        'checkout.session.async_payment_succeeded': 'paid',
        'checkout.session.async_payment_failed': 'failed',
        'checkout.session.expired': 'cancelled',
      }
      if (states[event.type] === 'paid' && session.payment_status !== 'paid') throw new Error('Unpaid Stripe session')
      return {
        ...base, p_state: states[event.type], p_order: order, p_session: session.id,
        p_intent: typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null,
        p_amount: session.amount_total, p_currency: session.currency,
      }
    }
    default:
      return { ...base, p_state: 'ignore' }
  }
}

export async function resolvedEventOperation(event: Stripe.Event,stripe: Stripe) {
  if (event.type !== 'charge.refunded' && event.type !== 'refund.updated') return eventOperation(event)
  const charge = event.type === 'charge.refunded' ? event.data.object :
    typeof event.data.object.charge === 'string' ? await stripe.charges.retrieve(event.data.object.charge) : event.data.object.charge
  if (!charge || !charge.metadata?.learnsphere_order) return { p_event:event.id,p_type:event.type,p_state:'ignore' }
  let refunded = 0
  for await (const refund of stripe.refunds.list({ charge:charge.id,limit:100 })) {
    if (refund.status === 'succeeded') refunded += refund.amount
  }
  return {
    p_event:event.id,p_type:event.type,p_state:'refunded',
    p_intent:typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id??null,
    p_amount:charge.amount,p_currency:charge.currency,p_refund_amount:refunded,
  }
}
