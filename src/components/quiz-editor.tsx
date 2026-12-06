'use client'

import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { saveCourse } from '@/actions/author'
import { Button, Input, Select, Textarea } from './ui'

type QuestionType = 'single_choice' | 'multiple_choice' | 'true_false'
export type QuizQuestion = {
  question_type: QuestionType; question_text: string; points: number
  options: { text: string; correct: boolean }[]
}
const choices = () => [{ text: '', correct: false }, { text: '', correct: false }]
const newQuestion = (): QuizQuestion => ({ question_type: 'single_choice',question_text: '',points: 1,options: choices() })

export function QuizEditor({ course, lesson, title, description = '', initial = [], passing = 70, attempts = 3, final = false }:
  { course: string; lesson: string; title: string; description?: string; initial?: QuizQuestion[]; passing?: number; attempts?: number; final?: boolean }) {
  const [questions,setQuestions] = useState(initial.length ? initial : [newQuestion()])
  function change(index: number, update: (q: QuizQuestion) => QuizQuestion) {
    setQuestions(current => current.map((question,i) => i === index ? update(question) : question))
  }
  return <form action={saveCourse} className="stack">
    <input type="hidden" name="course" value={course} /><input type="hidden" name="operation" value="quiz" />
    <input type="hidden" name="lesson_id" value={lesson} /><input type="hidden" name="questions" value={JSON.stringify(questions)} />
    <Input label="Quiz title" name="title" defaultValue={title} maxLength={160} required />
    <Textarea label="Instructions" name="description" defaultValue={description} maxLength={2000} />
    <div className="form-grid"><Input label="Pass percentage" name="passing_percentage" type="number" defaultValue={passing} min={1} max={100} required />
      <Input label="Attempt limit" name="attempts_allowed" type="number" defaultValue={attempts} min={1} max={25} required /></div>
    <label className="check"><input type="checkbox" name="is_final_assessment" defaultChecked={final} /> Final assessment</label>
    {questions.map((question,i) => <fieldset className="panel stack" key={i}><legend>Question {i + 1}</legend>
      <Input label="Question" value={question.question_text} maxLength={1000} required onChange={event => change(i,q=>({ ...q,question_text:event.target.value }))} />
      <div className="form-grid"><Select label="Answer type" value={question.question_type} onChange={event => {
        const type = event.target.value as QuestionType
        change(i,q=>({ ...q,question_type:type,options:type === 'true_false' ? [{ text:'True',correct:false },{text:'False',correct:false}] : choices() }))
      }}><option value="single_choice">Single choice</option><option value="multiple_choice">Multiple select</option><option value="true_false">True or false</option></Select>
        <Input label="Points" type="number" value={question.points} min={1} max={100} required onChange={event => change(i,q=>({ ...q,points:Number(event.target.value) }))} /></div>
      {question.options.map((option,j) => <div className="inline" key={j}>
        <Input label={'Answer ' + (j+1)} value={option.text} required maxLength={500} readOnly={question.question_type === 'true_false'}
          onChange={event => change(i,q=>({ ...q,options:q.options.map((o,k)=>k===j?{ ...o,text:event.target.value }:o) }))} />
        <label className="check mt-5"><input
          type={question.question_type === 'multiple_choice' ? 'checkbox' : 'radio'}
          name={'correct-' + i} checked={option.correct}
          onChange={event => change(i,q=>({ ...q,options:q.options.map((o,k)=>({ ...o,correct:k===j?event.target.checked:q.question_type==='multiple_choice'&&o.correct })) }))}
        /> Correct</label>
        {question.options.length > 2 && <Button type="button" className="secondary small mt-5" aria-label={'Remove answer ' + (j+1)} onClick={() => change(i,q=>({ ...q,options:q.options.filter((_,k)=>k!==j) }))}><Trash2 size={15} /></Button>}
      </div>)}
      <div className="inline">
        {question.question_type !== 'true_false' && question.options.length < 8 && <Button type="button" className="secondary small" onClick={() => change(i,q=>({ ...q,options:[...q.options,{text:'',correct:false}] }))}>Add option</Button>}
        {questions.length > 1 && <Button type="button" className="danger small" onClick={() => setQuestions(current=>current.filter((_,j)=>i!==j))}>Remove question</Button>}
      </div>
    </fieldset>)}
    <div className="inline"><Button type="button" className="secondary" disabled={questions.length>=40} onClick={() => setQuestions(current=>[...current,newQuestion()])}><Plus size={16} /> Add question</Button><Button>Save quiz</Button></div>
  </form>
}
