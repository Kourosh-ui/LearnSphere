import { describe,expect,it } from 'vitest'
import Stripe from 'stripe'
import { eventOperation,resolvedEventOperation } from '@/lib/stripe'
import { safePath } from '@/lib/config'
import { matchesFileSignature } from '@/lib/uploads'

const stripe = new Stripe('sk_test_local_signature_fixture')
const secret = 'whsec_local_signature_fixture'
const order = 'c68423c5-30a6-463c-8ada-ac45d7cd4f75'
function checkout(type:string,paymentStatus:string) {
  return {
    id:'evt_test',type,data:{ object:{
      id:'cs_test',mode:'payment',client_reference_id:order,metadata:{learnsphere_order:order},
      amount_total:3900,currency:'usd',payment_intent:'pi_test',payment_status:paymentStatus,
    } },
  }
}
describe('Stripe events',()=>{
  it('verifies a signature against the exact request body',()=>{
    const raw=JSON.stringify(checkout('checkout.session.completed','paid'))
    const signature=stripe.webhooks.generateTestHeaderString({payload:raw,secret})
    const event=stripe.webhooks.constructEvent(raw,signature,secret)
    expect(eventOperation(event)).toEqual({
      p_event:'evt_test',p_type:'checkout.session.completed',p_state:'paid',p_order:order,p_session:'cs_test',
      p_intent:'pi_test',p_amount:3900,p_currency:'usd',
    })
    expect(()=>stripe.webhooks.constructEvent(raw+' ',signature,secret)).toThrow()
    expect(()=>stripe.webhooks.constructEvent(raw,signature,'whsec_other')).toThrow()
  })
  it.each([
    ['checkout.session.completed','unpaid','waiting'],
    ['checkout.session.async_payment_succeeded','paid','paid'],
    ['checkout.session.async_payment_failed','unpaid','failed'],
    ['checkout.session.expired','unpaid','cancelled'],
  ])('normalizes %s', (type,status,state)=>{
    expect(eventOperation(checkout(type,status) as unknown as Stripe.Event).p_state).toBe(state)
  })
  it('uses only succeeded refund amounts',async()=>{
    const event={id:'evt_refund',type:'charge.refunded',data:{object:{
      id:'ch_test',amount:3900,currency:'usd',amount_refunded:3900,payment_intent:'pi_test',
      metadata:{learnsphere_order:order},
    }}} as unknown as Stripe.Event
    const stripeRefunds={refunds:{list:async function* () {
      yield {status:'succeeded',amount:1000}
      yield {status:'pending',amount:2900}
    }}} as unknown as Stripe
    await expect(resolvedEventOperation(event,stripeRefunds)).resolves.toMatchObject({p_state:'refunded',p_refund_amount:1000})
  })
  it('rejects mismatched orders',()=>{
    const event=checkout('checkout.session.completed','paid')
    event.data.object.client_reference_id='different'
    expect(()=>eventOperation(event as unknown as Stripe.Event)).toThrow('Invalid checkout binding')
  })
})
describe('request boundaries',()=>{
  it.each(['//example.com','/\\example.com','https://example.com','/\n/example.com'])('rejects an unsafe redirect %s',value=>{
    expect(safePath(value)).toBe('/account')
  })
  it('preserves a valid application path',()=>expect(safePath('/courses?q=design')).toBe('/courses?q=design'))
  it('checks content signatures before attaching media',()=>{
    const encode=(value:string)=>new TextEncoder().encode(value)
    expect(matchesFileSignature('application/pdf',encode('%PDF-1.7'))).toBe(true)
    expect(matchesFileSignature('application/pdf',encode('<html>'))).toBe(false)
    expect(matchesFileSignature('video/mp4',encode('0000ftypmp42'))).toBe(true)
    expect(matchesFileSignature('text/plain',Uint8Array.from([65,0,66]))).toBe(false)
  })
})
