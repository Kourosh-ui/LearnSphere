import Link from 'next/link'
import { ArrowRight, BookOpen, CircleAlert, CircleCheck } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { titleCase } from '@/lib/format'

export type Search = Record<string, string | string[] | undefined>
export function param(search: Search, key: string) {
  const value = search[key]
  return typeof value === 'string' ? value : ''
}

export function Button({ className = '', ...props }: ComponentProps<'button'>) {
  return <button {...props} className={'button ' + className} />
}
export function ButtonLink({ className = '', ...props }: ComponentProps<typeof Link>) {
  return <Link {...props} className={'button ' + className} />
}
export function Input(props: ComponentProps<'input'> & { label: string }) {
  const { label, ...input } = props
  return <label className="field">{label}<input {...input} /></label>
}
export function Textarea({ label, ...props }: ComponentProps<'textarea'> & { label: string }) {
  return <label className="field">{label}<textarea rows={4} {...props} /></label>
}
export function Select({ label, children, ...props }: ComponentProps<'select'> & { label: string }) {
  return <label className="field">{label}<select {...props}>{children}</select></label>
}
export function Notice({ search }: { search: Search }) {
  const error = param(search, 'error').slice(0, 250)
  const notice = param(search, 'notice').slice(0, 250)
  if (!error && !notice) return null
  return <div className={'notice ' + (error ? 'notice-error' : '')} role={error ? 'alert' : 'status'}>
    {error ? <CircleAlert size={19} /> : <CircleCheck size={19} />}{error || notice}
  </div>
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><BookOpen size={24} /><h3>{title}</h3>{children}</div>
}
export function Badge({ children }: { children: string }) {
  return <span className={'badge badge-' + children.replaceAll(' ', '-')}>{titleCase(children)}</span>
}
export function PageHeading({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <header className="page-heading"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action}</header>
}
export function Table({ columns, children }: { columns: string[]; children: ReactNode }) {
  return <div className="table-wrap"><table><thead><tr>{columns.map(col => <th key={col} scope="col">{col}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
}
export function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className="stat"><span>{label}</span><strong>{value}</strong></div>
}
export function Pagination({ path, page, total, size, filters = {} }: { path: string; page: number; total: number; size: number; filters?: Record<string, string> }) {
  const pages = Math.ceil(total / size)
  if (pages < 2) return null
  const href = (target: number) => path + '?' + new URLSearchParams({ ...filters, page: String(target) })
  return <nav className="pagination" aria-label="Pagination">
    {page > 1 && <ButtonLink className="secondary small" href={href(page - 1)}>Previous</ButtonLink>}
    <span>Page {page} of {pages}</span>
    {page < pages && <ButtonLink className="secondary small" href={href(page + 1)}>Next <ArrowRight size={16} /></ButtonLink>}
  </nav>
}
export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return <nav aria-label="Breadcrumb" className="breadcrumb">{items.map((item, i) => <span key={item.label}>
    {i > 0 && <span aria-hidden="true"> / </span>}{item.href ? <Link href={item.href}>{item.label}</Link> : item.label}
  </span>)}</nav>
}

export function Tabs({ label,items,current }: {label:string;items:{label:string;href:string}[];current:string}) {
  return <nav className="tabs" aria-label={label}>
    {items.map(item=><Link key={item.href} href={item.href} aria-current={current===item.href?'page':undefined}>{item.label}</Link>)}
  </nav>
}
