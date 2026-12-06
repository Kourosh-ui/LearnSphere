'use server'

import { z } from 'zod'
import { requireActiveEnrollment,requireRole } from '@/lib/auth'
import { field,input,read,uuid } from '@/lib/data'
import { act } from './helpers'

const slugSchema = z.string().min(1).max(125).regex(/^[a-z0-9-]+$/)
async function enrollmentForLesson(lesson: string) {
  const { db } = await requireRole('student')
  const row = read(await db.from('lessons').select('version_id').eq('id',lesson).single())
  if (!row) throw new Error('Lesson unavailable')
  return requireActiveEnrollment(row.version_id)
}

export async function completeLesson(form: FormData) {
  const lesson = input(uuid,field(form,'lesson'))
  const slug = input(slugSchema,field(form,'slug'))
  return act('/learn/'+slug+'/'+lesson,async ()=>{
    const {db} = await enrollmentForLesson(lesson)
    const completed = read(await db.rpc('save_progress',{ p_lesson:lesson,p_complete:true }))
    if (completed) return '/learn/'+slug+'/'+lesson+'?notice=Course+complete.+Your+certificate+is+ready.'
  },'Lesson completed.')
}

export async function submitQuiz(form: FormData) {
  const lesson = input(uuid,field(form,'lesson'))
  const slug = input(slugSchema,field(form,'slug'))
  return act('/learn/'+slug+'/'+lesson,async ()=>{
    const {db} = await enrollmentForLesson(lesson)
    const quiz = read(await db.from('quizzes').select('id').eq('lesson_id',lesson).eq('is_published',true).single())
    if (!quiz) throw new Error('Quiz unavailable')
    const entries: Record<string,string[]> = {}
    for (const [name,value] of form.entries()) {
      if (!name.startsWith('question:')) continue
      const id = input(uuid,name.slice(9))
      entries[id] ??= []
      entries[id].push(input(uuid,value))
    }
    read(await db.rpc('submit_quiz',{ p_quiz:quiz.id,p_answers:input(z.record(uuid,z.array(uuid).max(8)),entries) }))
  },'Quiz graded. Your results are below.')
}

export async function writeReview(form:FormData) {
  const course = input(uuid,field(form,'course'))
  return act('/student/courses/'+course,async ()=>{
    const {db} = await requireRole('student')
    const rating = input(z.coerce.number().int().min(1).max(5),field(form,'rating'))
    const text = input(z.string().trim().min(1,'Write a short review.').max(3000),field(form,'review_text'))
    read(await db.rpc('write_review',{ p_course:course,p_rating:rating,p_text:text }))
  },'Review saved.')
}
