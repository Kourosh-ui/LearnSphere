'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BookOpen, ChartNoAxesCombined, CircleUserRound, ClipboardCheck, CreditCard, Folder, GraduationCap, LayoutDashboard, ListChecks, ReceiptText, Settings, Star, Users } from 'lucide-react'

const icons = {
  dashboard: LayoutDashboard, courses: BookOpen, students: Users, instructors: Users, users: Users,
  analytics: ChartNoAxesCombined, profile: CircleUserRound, settings: Settings, orders: ReceiptText,
  certificates: GraduationCap, 'course-approvals': ClipboardCheck, categories: Folder, payments: CreditCard,
  reviews: Star, reports: ChartNoAxesCombined, 'audit-logs': ListChecks,
}
export type View = keyof typeof icons
export type NavItem = { view: View; label: string }

export function Sidebar({ area, label, navigation }: { area: string; label: string; navigation: readonly NavItem[] }) {
  const pathname = usePathname()
  return <aside className="sidebar"><p className="sidebar-title">{label}</p><nav className="sidebar-list" aria-label={label}>
    {navigation.map(({ view,label }) => {
      const href = '/' + area + '/' + view
      const Icon = icons[view]
      return <Link href={href} key={view} aria-current={pathname === href || pathname.startsWith(href + '/') ? 'page' : undefined}><Icon size={17} />{label}</Link>
    })}
  </nav></aside>
}
