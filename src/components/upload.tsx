'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Upload } from 'lucide-react'
import { Button, Input } from './ui'
import { browserSupabase } from '@/lib/supabase/client'
import { fileRules, type UploadBucket } from '@/lib/uploads'

export function UploadForm({ course,lesson = null,bucket,label }: { course: string; lesson?: string | null; bucket: UploadBucket; label: string }) {
  const router = useRouter()
  const [status,setStatus] = useState('')
  const [busy,setBusy] = useState(false)
  const [failed,setFailed] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const file = new FormData(form).get('file')
    if (!(file instanceof File) || file.size === 0) return
    setBusy(true)
    setFailed(false)
    setStatus('Uploading…')
    const payload = { course,lesson,bucket,name: file.name,mime: file.type,size: file.size }
    const request = async (path?: string) => {
      const response = await fetch('/api/uploads', { method: 'POST',headers: { 'Content-Type': 'application/json' },body: JSON.stringify({ ...payload,path }) })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error || 'Upload failed.')
      return body as { path: string; token: string }
    }
    try {
      const { path,token } = await request()
      const { error } = await browserSupabase().storage.from(bucket).uploadToSignedUrl(path,token,file,{ contentType: file.type })
      if (error) throw new Error('Storage rejected the upload. Check the file size and format.')
      await request(path)
      form.reset()
      setStatus('Upload saved.')
      router.refresh()
    } catch (error) {
      setFailed(true)
      setStatus(error instanceof Error ? error.message : 'Upload failed.')
    } finally { setBusy(false) }
  }
  return <form onSubmit={submit} className="stack">
    <Input label={label} name="file" type="file" accept={fileRules[bucket].types.map(type => type.mime).join(',')} required />
    <div><Button className="secondary small" disabled={busy}><Upload size={15} /> Upload</Button></div>
    {status && <p role={failed ? 'alert' : 'status'} className="muted">{status}</p>}
  </form>
}
