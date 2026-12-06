import { notFound } from 'next/navigation'
import { Certificate,type CertificateFields } from '@/components/certificate'
import { ButtonLink,Empty,PageHeading } from '@/components/ui'
import { json,read,uuid } from '@/lib/data'
import { supabase } from '@/lib/supabase/server'

export default async function Verification({params}:{params:Promise<{code:string}>}) {
  const code=uuid.safeParse((await params).code)
  if (!code.success) notFound()
  const db=await supabase()
  const certificate=db?json<CertificateFields|null>(read(await db.rpc('verify_certificate',{p_code:code.data})),null):null
  return <section className="container page"><PageHeading title={certificate?'Verified certificate':'Certificate verification'} />
    {certificate?<div className="max-w-3xl"><Certificate certificate={certificate} /></div>:<Empty title="Certificate could not be verified"><ButtonLink className="secondary" href="/verify">Check another code</ButtonLink></Empty>}
  </section>
}
