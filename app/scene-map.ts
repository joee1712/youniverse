import { labels, type View } from './content'
import type { Spot, World } from './world'
import { titles, type Page } from './together/model'

// The moon in the bedroom still grants a wish. The town telescope opens the observatory.
export const activities = {
  time: 'time',
  closet: 'closet',
  notes: 'notes',
  easel: 'draw',
  lamp: 'light',
  cafe: 'cafe',
  garden: 'garden',
  observatory: 'sky',
  hug: 'hug',
} as const satisfies Record<string, Page>
export type Activity = keyof typeof activities
export type SceneKey = Activity | View
export const isActivity = (id: SceneKey): id is Activity => Object.hasOwn(activities, id)
export const label = (id: SceneKey) => (isActivity(id) ? titles[activities[id]] : labels[id])
export const artwork = {
  room: '/youniverse/paws-room.webp',
  mobile: '/youniverse/paws-mobile.webp',
  city: '/youniverse/city.webp',
  town: '/youniverse/town.webp',
}
type Region = [SceneKey, number, number, number, number, number, number, number, number]
// Centers and touch areas, as a percentage of each complete image. Portrait has its own dimensions.
const bedroom: Region[] = [
  ['town', 5.8, 46, 4.5, 44, 9.8, 54, 9, 24],
  ['album', 31.5, 23.4, 19.6, 34.6, 13.3, 10, 19.5, 6],
  ['camera', 28.9, 59.2, 24.9, 47.3, 5.8, 9, 10, 6.5],
  ['sync', 37.6, 53, 38.1, 47.3, 9, 11, 13.6, 7.4],
  ['cat', 48.5, 54.8, 51.5, 48.8, 10.3, 9, 15, 7.4],
  ['os', 78.8, 46.7, 69.4, 41.2, 7.8, 10, 8.8, 5],
  ['map', 76.6, 24.6, 74.8, 20, 12.8, 15, 14, 9.9],
  ['miss', 86.4, 46.8, 77.9, 41.2, 6.7, 9.7, 8, 5],
  ['music', 71.4, 46.4, 14, 62, 6.6, 10, 22, 10.5],
  ['sky', 57.9, 17, 52, 17.2, 7.2, 10, 13, 7],
  ['time', 22.5, 58.2, 14.8, 45, 5.8, 10.5, 10.6, 9.1],
  ['closet', 17.6, 36.7, 91, 33, 12.5, 31, 17.5, 39],
  ['notes', 31.4, 36, 15.6, 23.6, 10.5, 14, 23.6, 13],
  ['movie', 89.5, 22.8, 74.2, 29.5, 12.8, 14.5, 15, 8.7],
  ['easel', 94.7, 58, 86.1, 63.5, 10, 26, 24, 18.7],
  ['lamp', 76.1, 37.4, 72.2, 36.5, 6.4, 7.5, 12.4, 4.4],
  ['journal', 84.7, 61, 75.4, 49.4, 7, 18, 9.8, 10.2],
  ['letters', 25.5, 68.6, 19.6, 52.4, 11, 8.3, 18.6, 5.8],
]
const seaside: Region[] = [
  ['home', 50, 14.2, 49.9, 23.3, 18, 19, 29.5, 14],
  ['movie', 21.8, 37.9, 18.6, 42.4, 23.5, 26, 33.9, 15.8],
  ['inbox', 79.1, 38.4, 81.3, 42.9, 22.5, 25, 33, 14.9],
  ['vase', 14.8, 66.4, 13.1, 67.6, 22, 25.2, 25.6, 15.4],
  ['camera', 85.3, 65.2, 87.2, 66.2, 21, 26.3, 25.4, 17.3],
  ['water', 50.5, 40.6, 50.1, 45.5, 17, 20, 28, 14.1],
  ['observatory', 23.5, 13, 17.7, 23.1, 17, 21.8, 29, 14.1],
  ['garden', 78.2, 13.6, 81, 23.5, 19.8, 20.8, 31.2, 14.1],
  ['cafe', 38, 64.4, 38, 65.5, 20.4, 27, 23.3, 17.7],
  ['easel', 61.6, 64.4, 62.1, 65.5, 22, 26.5, 23.2, 17.6],
  ['hug', 50, 82.6, 49.4, 81, 24, 8.4, 41, 10],
]
const asSpots = (list: Region[]): Spot[] =>
  list.map(([id, x, y, mx, my, w, h]) => [id, x, y, mx, my, w, h, false])
export const room = asSpots(bedroom),
  city = asSpots(seaside)
export const portraitSize = (town: boolean, id: SceneKey) => {
  const r = (town ? seaside : bedroom).find((r) => r[0] === id)
  return r ? [r[7], r[8]] : [10, 8]
}
type Area = 'room' | 'city'
export function restoreArtwork(d: World, area: Area, portrait: boolean) {
  const scene = portrait ? (area === 'room' ? 'mobile' : 'town') : area
  d.scenes[scene] = artwork[scene]
  const ref = area === 'room' ? room : city
  for (const s of d[area]) {
    const original = ref.find((p) => p[0] === s[0])
    if (!original) continue
    if (portrait) {
      s[3] = original[3]
      s[4] = original[4]
    } else {
      s[1] = original[1]
      s[2] = original[2]
      s[5] = original[5]
      s[6] = original[6]
    }
  }
}
// Upgrade old published worlds and drafts in memory. Never write to Supabase on page load.
// Preserve uploaded art and its existing tap positions, and merge the new keys by name.
export function withScenes(w: World): World {
  const scenes = { ...w.scenes }
  function merge(area: Area, portrait: 'mobile' | 'town', ref: Spot[]): Spot[] {
    const old = w[area]
    const wide = scenes[area] === '/' + area + '.webp' ||
      (area === 'room' && scenes.room === '/youniverse/room.webp')
    const tall = scenes[portrait] === '/' + portrait + '.webp' ||
      (portrait === 'mobile' && scenes.mobile === '/youniverse/mobile.webp')
    if (wide) scenes[area] = artwork[area]
    if (tall) scenes[portrait] = artwork[portrait]
    return ref.map((s): Spot => {
      const prior = old.find((p) => p[0] === s[0])
      if (!prior) return [...s]
      return [
        s[0],
        wide ? s[1] : prior[1],
        wide ? s[2] : prior[2],
        tall ? s[3] : prior[3],
        tall ? s[4] : prior[4],
        wide ? s[5] : prior[5],
        wide ? s[6] : prior[6],
        prior[7] ?? false,
      ]
    })
  }
  return { ...w, scenes, room: merge('room', 'mobile', room), city: merge('city', 'town', city) }
}
