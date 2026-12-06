import { Footer, Navbar } from '@/components/layout'
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <><Navbar /><main id="main">{children}</main><Footer /></>
}
