import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Youniverse',
    short_name: 'Youniverse',
    description: 'Our little room by the sea.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#301932',
    theme_color: '#301932',
    icons: [
      { src: '/app-icons/heart-192.png', type: 'image/png', sizes: '192x192', purpose: 'any' },
      { src: '/app-icons/heart-512.png', type: 'image/png', sizes: '512x512', purpose: 'any' },
      { src: '/app-icons/maskable.png', type: 'image/png', sizes: '512x512', purpose: 'maskable' },
    ],
  }
}
