import Link from 'next/link'
import { Search as SearchIcon } from 'lucide-react'
import { CourseCard } from '@/components/courses'
import { Button, Empty, Input, PageHeading, Pagination, Select, param, type Search } from '@/components/ui'
import { catalogue, categories, starterCategories } from '@/lib/catalogue'
import { levels } from '@/lib/data'
import { titleCase } from '@/lib/format'

export const metadata = { title: 'Course catalogue' }
export default async function Courses({ searchParams }: { searchParams: Promise<Search> }) {
  const query = await searchParams
  const filters = Object.fromEntries(['q','category','level','price','sort'].map(key => [key, param(query,key).slice(0,120)]))
  const page = Math.min(10000, Math.max(1, Number.parseInt(param(query, 'page'), 10) || 1))
  const [result, categoryList] = await Promise.all([catalogue(filters,page,9),categories()])
  return <><div className="public-banner"><div className="container"><PageHeading title="Course catalogue" subtitle="Find practical courses that fit your interests and experience." /></div></div>
    <section className="container page">
      <form className="filters" role="search">
        <Input label="Search" name="q" defaultValue={filters.q} placeholder="Search courses" />
        <Select label="Category" name="category" defaultValue={filters.category}><option value="">All categories</option>{(categoryList.length ? categoryList : starterCategories).map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}</Select>
        <Select label="Difficulty" name="level" defaultValue={filters.level}><option value="">All levels</option>{levels.map(level => <option key={level} value={level}>{titleCase(level)}</option>)}</Select>
        <Select label="Price" name="price" defaultValue={filters.price}><option value="">Any price</option><option value="under-50">Under 50 in listed currency</option><option value="50-plus">50 and above in listed currency</option></Select>
        <Select label="Sort" name="sort" defaultValue={filters.sort || 'newest'}><option value="newest">Newest</option><option value="popular">Popularity</option><option value="price-low">Price, low to high</option><option value="price-high">Price, high to low</option></Select>
        <Button><SearchIcon size={17} /> Apply</Button>
      </form>
      <div className="split mb-4"><p className="muted">{result.total} {result.total === 1 ? 'course' : 'courses'}</p><Link href="/courses" className="text-link">Clear filters</Link></div>
      {result.items.length ? <div className="course-grid">{result.items.map(course => <CourseCard course={course} key={course.id} />)}</div> :
        <Empty title="No courses found"><p>Try a different search or clear the filters.</p></Empty>}
      <Pagination path="/courses" size={9} total={result.total} filters={filters} page={page} />
    </section></>
}
