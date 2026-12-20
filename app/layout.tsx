import type { Metadata, Viewport } from 'next'
import { MobileApp } from './mobile'
import './globals.css'

export const viewport: Viewport = { themeColor: '#301932' }
export const metadata: Metadata = {
  title: 'Youniverse · Our Little Room',
  description: 'A place by the sea, just for us.',
  applicationName: 'Youniverse',
  appleWebApp: { capable: true, title: 'Youniverse', statusBarStyle: 'default' },
  icons: { icon: '/favicon.svg', apple: '/app-icons/apple.png' },
  robots: { index: false, follow: false },
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <MobileApp>{children}</MobileApp>
      </body>
    </html>
  )
}
