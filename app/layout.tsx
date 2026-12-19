import type { Metadata } from 'next'
import './globals.css'
export const metadata: Metadata = {
  title: 'Youniverse · Our Little Room',
  description: 'A place by the sea, just for us.',
  icons: { icon: '/favicon.svg' },
  robots: { index: false, follow: false },
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
