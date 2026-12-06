import { redirect } from 'next/navigation'
import { Button, Input, Notice, PageHeading, type Search } from '@/components/ui'
import { uuid } from '@/lib/data'

async function verify(form:FormData) {
  'use server'
  const code=uuid.safeParse(String(form.get('code')||'').trim())
  redirect(code.success?'/verify/'+code.data:'/verify?error=Enter+a+valid+certificate+code.')
}
export default async function Verify({ searchParams }: { searchParams:Promise<Search> }) {
  return <section className="container page"><PageHeading title="Verify a certificate" subtitle="Enter the verification code shown on the certificate." /><Notice search={await searchParams} />
    <form action={verify} className="panel stack max-w-xl"><Input label="Certificate code" name="code" required maxLength={36} /><div><Button>Verify certificate</Button></div></form>
  </section>
}
