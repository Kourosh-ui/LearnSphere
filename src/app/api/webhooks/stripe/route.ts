import { stripeClient, resolvedEventOperation } from '@/lib/stripe'
import { serviceClient } from '@/lib/supabase/admin'
import type Stripe from 'stripe'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const signature = request.headers.get('stripe-signature')
  if (!signature) return Response.json({ error: 'Missing Stripe signature' }, { status: 400 })
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret?.startsWith('whsec_')) return Response.json({ error: 'Webhook setup required' }, { status: 503 })
  let stripe: Stripe
  try { stripe = stripeClient() } catch {
    return Response.json({ error:'Stripe setup required' },{ status:503 })
  }
  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, secret)
  } catch {
    return Response.json({ error: 'Invalid Stripe signature or payload' }, { status: 400 })
  }
  try {
    const operation = await resolvedEventOperation(event,stripe)
    if (operation.p_state !== 'ignore') {
      const { error } = await serviceClient().rpc('stripe_event', operation)
      if (error) throw error
    }
    return Response.json({ received: true })
  } catch (error) {
    console.error('Stripe webhook processing failed', { event: event.id, type: event.type, code: error && typeof error === 'object' && 'code' in error ? error.code : undefined })
    return Response.json({ error: 'Payment processing will be retried' }, { status: 503 })
  }
}
