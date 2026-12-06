import { CourseEditor } from '@/components/course-editor'
import type { Search } from '@/components/ui'
export default async function Page({ params,searchParams }: { params:Promise<{courseId:string}>;searchParams:Promise<Search> }) {
  return <CourseEditor id={(await params).courseId} area="instructor" search={await searchParams} />
}
