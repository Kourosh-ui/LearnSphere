'use client'

import { Button,ButtonLink,PageHeading } from '@/components/ui'
export default function ErrorPage({reset}:{reset:()=>void}) {
  return <main id="main" className="container page"><PageHeading title="Something went wrong" subtitle="Try reloading this page or return to the catalogue." />
    <div className="inline"><Button onClick={reset}>Try again</Button><ButtonLink className="secondary" href="/courses">Browse courses</ButtonLink></div>
  </main>
}
