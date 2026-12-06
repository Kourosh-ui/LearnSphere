import { ButtonLink,PageHeading } from '@/components/ui'
export default function NotFound() {
  return <main id="main" className="container page"><PageHeading title="Page unavailable" subtitle="The page may have moved or may require a different account." /><ButtonLink href="/courses">Browse courses</ButtonLink></main>
}
