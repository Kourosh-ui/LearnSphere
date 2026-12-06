'use client'
import { Printer } from 'lucide-react'
import { Button } from './ui'
export function PrintButton() {
  return <Button type="button" onClick={()=>window.print()}><Printer size={17} /> Print or save as PDF</Button>
}
