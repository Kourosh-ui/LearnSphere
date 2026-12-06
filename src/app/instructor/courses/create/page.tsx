import { createCourse } from '@/actions/author'
import { requireInstructor } from '@/lib/auth'
import { Breadcrumb, Button, Input, Notice, PageHeading, type Search } from '@/components/ui'

export default async function Create({ searchParams }: { searchParams:Promise<Search> }) {
  await requireInstructor()
  return <><Breadcrumb items={[{ label:'Courses',href:'/instructor/courses' },{ label:'Create' }]} />
    <PageHeading title="Create a course" subtitle="Start with a title. You can change it and add lessons in the draft editor." />
    <Notice search={await searchParams} /><form action={createCourse} className="panel stack max-w-xl">
      <Input label="Course title" name="title" required maxLength={160} placeholder="e.g. Fundamentals of product design" />
      <div><Button>Create draft</Button></div>
    </form></>
}
