'use client'

import { useId,useRef } from 'react'
import { Button } from './ui'

export function ConfirmSubmit({ label,title,description }: {label:string;title:string;description:string}) {
  const dialog=useRef<HTMLDialogElement>(null)
  const trigger=useRef<HTMLButtonElement>(null)
  const id=useId()
  return <>
    <button ref={trigger} type="button" className="button danger small" onClick={()=>dialog.current?.showModal()}>{label}</button>
    <dialog ref={dialog} className="confirm-dialog" aria-labelledby={id} onClose={()=>trigger.current?.focus()}>
      <h2 id={id}>{title}</h2>
      <p className="muted">{description}</p>
      <div className="inline">
        <Button type="button" className="secondary" onClick={()=>dialog.current?.close()} autoFocus>Cancel</Button>
        <Button type="submit" className="danger" onClick={()=>dialog.current?.close()}>{label}</Button>
      </div>
    </dialog>
  </>
}
