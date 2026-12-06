'use server'

import { z } from 'zod'
import { defaultCurrency } from '@/lib/config'
import { field, input, levels, lessonTypes, list, parseJson, read, uuid } from '@/lib/data'
import { requireInstructor } from '@/lib/auth'
import { act } from './helpers'

const short = z.string().trim().min(1,'Enter a title.').max(160)
const optionalUuid = z.union([uuid,z.literal('')])
const question = z.object({
  question_text: z.string().trim().min(1).max(1000),
  question_type: z.enum(['single_choice','multiple_choice','true_false']),
  points: z.number().int().min(1).max(100),
  options: z.array(z.object({ text: z.string().trim().min(1).max(500),correct: z.boolean() })).min(2).max(8),
}).refine(q => {
  const count = q.options.filter(o => o.correct).length
  return count > 0 && (q.question_type === 'multiple_choice' || count === 1)
}, 'Choose the correct answer for every question.')

export async function createCourse(form: FormData) {
  return act('/instructor/courses/create', async () => {
    const { db } = await requireInstructor()
    const title = input(short,field(form,'title'))
    const id = read(await db.rpc('create_course',{ p_title: title,p_currency: defaultCurrency() }))
    return '/instructor/courses/' + id + '/edit?notice=Course+draft+created.'
  })
}

export async function saveCourse(form: FormData) {
  const course = input(uuid,field(form,'course'))
  const path = '/instructor/courses/' + course + '/edit'
  return act(path, async () => {
    const { db } = await requireInstructor()
    const op = input(z.enum(['revise','submit','details','section','lesson','move-section','move-lesson','delete-lesson','delete-section','delete-resource','quiz']),field(form,'operation'))
    const formId = field(form,'id')
    const title = field(form,'title')
    const description = field(form,'description')
    let data = {}
    switch (op) {
      case 'details':
        data = {
          title: input(short,title),
          description: input(z.string().trim().max(12000),description),
          category_id: input(optionalUuid,field(form,'category_id')),
          difficulty_level: input(z.enum(levels),field(form,'difficulty_level')),
          language: input(z.string().trim().min(2).max(60),field(form,'language')),
          price_amount: input(z.coerce.number().int().min(100).max(1000000),field(form,'price_amount')),
          learning_outcomes: input(z.array(z.string().max(300)).max(25),list(field(form,'learning_outcomes'))),
          requirements: input(z.array(z.string().max(300)).max(25),list(field(form,'requirements'))),
        }
        break
      case 'section':
        data = { id: input(optionalUuid,formId),title: input(short,title),description: input(z.string().max(2000),description) }
        break
      case 'lesson':
        data = {
          id: input(optionalUuid,formId),section_id: input(uuid,field(form,'section_id')),title: input(short,title),
          description: input(z.string().max(2000),description),lesson_type: input(z.enum(lessonTypes),field(form,'lesson_type')),
          content: input(z.string().max(30000),field(form,'content')),
          duration_seconds: input(z.coerce.number().int().min(0).max(86400),field(form,'duration_seconds')),
          is_preview: form.has('is_preview'),is_required: form.has('is_required'),
        }
        break
      case 'move-section':
      case 'move-lesson':
        data = { id: input(uuid,formId), direction: input(z.enum(['up','down']),field(form,'direction')) }
        break
      case 'delete-section':
      case 'delete-lesson':
      case 'delete-resource':
        data = { id: input(uuid,formId) }
        break
      case 'quiz':
        data = {
          title: input(short,title),description: input(z.string().max(2000),description),lesson_id: input(uuid,field(form,'lesson_id')),
          passing_percentage: input(z.coerce.number().int().min(1).max(100),field(form,'passing_percentage')),
          attempts_allowed: input(z.coerce.number().int().min(1).max(25),field(form,'attempts_allowed')),
          is_final_assessment: form.has('is_final_assessment'),
          questions: input(z.array(question).min(1,'Add at least one question.').max(40),parseJson(field(form,'questions'))),
        }
        break
    }
    read(await db.rpc('save_course',{ p_course: course,p_op: op,p_data: data }))
  }, field(form,'operation') === 'submit' ? 'Course submitted for review.' : 'Course updated.')
}
