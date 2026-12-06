import { notFound } from 'next/navigation'
import { BookOpen, Mail } from 'lucide-react'
import { ButtonLink, PageHeading } from '@/components/ui'

const copy = {
  about: { title: 'About LearnSphere', body: [
    ['Practical learning', 'LearnSphere brings video lessons, readings, downloadable resources, and assessments together in one place. Browse a curriculum before enrolling and resume lessons on your schedule.'],
    ['Created by instructors', 'Instructors build courses, and administrators review each submission before it appears in the catalogue.'],
    ['Proof of completion', 'Complete required lessons and pass any final assessment to earn a certificate that can be verified online.'],
  ] },
  terms: { title: 'Terms and conditions', body: [
    ['Accounts', 'Keep your account credentials secure and provide accurate information. Contact support if you believe someone has accessed your account.'],
    ['Courses and materials', 'Purchases grant personal access to the course materials, subject to these terms. Do not redistribute course files or share your account. Access may be revoked upon refund.'],
    ['Payments and refunds', 'Prices are shown before payment. Contact support with your order reference for refund requests. Applicable consumer rights remain in effect.'],
    ['Acceptable use', 'Respect instructors and learners. Accounts may be suspended for misuse, unlawful conduct, or unauthorized access.'],
  ] },
  privacy: { title: 'Privacy policy', body: [
    ['Information we process', 'LearnSphere uses account details, order references, course activity, submitted assessments, and reviews to operate the platform.'],
    ['Service providers', 'Supabase provides authentication, data storage, and media storage. Stripe processes payments and receives the information required to complete your purchase. LearnSphere does not store card numbers.'],
    ['Public information', 'Published reviews display your name. A certificate verification link exposes the recipient name, course, and issue date to anyone who has the verification code.'],
    ['Your choices', 'You can edit your profile and manage your password from your account. Contact support to request access, correction, or deletion.'],
  ] },
} as const

export default async function Info({ params }: { params: Promise<{ info: string }> }) {
  const { info } = await params
  if (info === 'contact') {
    const email = process.env.CONTACT_EMAIL
    return <section className="container page"><PageHeading title="Contact LearnSphere" subtitle="Get help with an account, an order, or teaching a course." />
      <div className="panel stack max-w-2xl"><h2>Email support</h2>{email ? <p><a className="text-link" href={'mailto:' + email}><Mail size={18} />{email}</a></p> : <p className="muted">Support contact details have yet to be configured.</p>}
        <p>For purchase questions, include your order reference from your dashboard.</p></div>
    </section>
  }
  if (!(info in copy) || !Object.hasOwn(copy,info)) notFound()
  const content = copy[info as keyof typeof copy]
  return <section className="container page"><PageHeading title={content.title} /><div className="stack max-w-3xl">
    {content.body.map(([title,text]) => <article className="panel" key={title}><h2>{title}</h2><p>{text}</p></article>)}
    {info === 'about' && <div><ButtonLink href="/courses"><BookOpen size={18} /> Explore courses</ButtonLink></div>}
  </div></section>
}
