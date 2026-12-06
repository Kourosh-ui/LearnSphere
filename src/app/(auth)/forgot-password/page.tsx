import AuthPage from '@/components/auth-page'
import type { Search } from '@/components/ui'
export default function Page({ searchParams }: { searchParams: Promise<Search> }) {
  return <AuthPage params={Promise.resolve({ mode: 'forgot-password' })} searchParams={searchParams} />
}
