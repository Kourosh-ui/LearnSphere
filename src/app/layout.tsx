import type { Metadata } from 'next'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import '@fontsource-variable/playfair-display'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'LearnSphere | Learn at your own pace', template: '%s | LearnSphere' },
  description: 'Discover practical, instructor-led courses and build skills at your own pace.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><a href="#main" className="skip-link">Skip to content</a>{children}</body></html>
}
