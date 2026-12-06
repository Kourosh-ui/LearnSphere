import { requireRole } from '@/lib/auth'
import type { Role } from '@/lib/data'
import { Navbar } from './layout'
import { Sidebar, type NavItem } from './sidebar'

export const navigation = {
  student: [
    { view: 'dashboard', label: 'Overview' }, { view: 'courses', label: 'My courses' }, { view: 'orders', label: 'Orders' },
    { view: 'certificates', label: 'Certificates' }, { view: 'profile', label: 'Profile' }, { view: 'settings', label: 'Settings' },
  ],
  instructor: [
    { view: 'dashboard', label: 'Overview' }, { view: 'courses', label: 'Courses' }, { view: 'students', label: 'Students' },
    { view: 'analytics', label: 'Analytics' }, { view: 'profile', label: 'Profile' }, { view: 'settings', label: 'Settings' },
  ],
  admin: [
    { view: 'dashboard', label: 'Overview' }, { view: 'users', label: 'Users' }, { view: 'students', label: 'Students' },
    { view: 'instructors', label: 'Instructors' }, { view: 'courses', label: 'Courses' }, { view: 'course-approvals', label: 'Course approvals' },
    { view: 'categories', label: 'Categories' }, { view: 'orders', label: 'Orders' }, { view: 'payments', label: 'Payments' },
    { view: 'reviews', label: 'Reviews' }, { view: 'reports', label: 'Reports' }, { view: 'audit-logs', label: 'Audit logs' }, { view: 'settings', label: 'Settings' },
  ],
} satisfies Record<Role, readonly NavItem[]>

export async function Workspace({ role, children }: { role: Role; children: React.ReactNode }) {
  await requireRole(role)
  return <><Navbar /><div className="workspace">
    <Sidebar area={role} label={role === 'admin' ? 'Administration' : role === 'student' ? 'Student workspace' : 'Instructor workspace'} navigation={navigation[role]} />
    <main className="workspace-body" id="main">{children}</main>
  </div></>
}
