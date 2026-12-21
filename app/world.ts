import { labels, type View, type Place } from './content'
export type Spot = [View | import('./scene-map').Activity, number, number, number, number, number, number, boolean?]
export const room: Spot[] = [
  ['town', 5.7, 43, 5.6, 55, 9, 24],
  ['album', 21.8, 40.6, 19.7, 49, 14, 10],
  ['camera', 17.4, 59, 20, 61.4, 7, 9],
  ['sync', 28.8, 58.1, 32.4, 61, 9, 9, true],
  ['cat', 43.5, 59.8, 49.3, 61.6, 9, 7, true],
  ['os', 84.1, 50.7, 82.8, 57, 9, 11],
  ['map', 85.5, 29.1, 87.3, 46.5, 15, 15],
  ['miss', 94.2, 51.8, 94, 58, 7.5, 8, true],
  ['music', 74.4, 50, 72.5, 57.2, 5, 7, true],
  ['sky', 59.4, 17.2, 56, 22.6, 6, 8, true],
]
export const city: Spot[] = [
  ['home', 48.9, 23, 55.2, 32, 15, 18],
  ['movie', 21.7, 35, 24, 42, 18, 21],
  ['inbox', 71.3, 36, 77, 43, 15, 20],
  ['vase', 17, 71, 22, 60, 20, 23],
  ['camera', 85.6, 66, 82, 59, 19, 22],
  ['water', 48.5, 53, 51, 51, 12, 12, true],
]

export type Gift = { title: string; note: string; when: string; image: string }
export type World = {
  radio?: import('./radio/shared').Station
  anniversary?: string
  room: Spot[]
  city: Spot[]
  scenes: { room: string; city: string; mobile: string; town: string }
  music: string
  track: string
  photos: { file: number; src: string; caption: string }[]
  films: { name: string; src: string; poster: string }[]
  letters: string[][]
  gifts: Gift[]
  pins: Place[]
  names: string[]
  notify: boolean[]
  paused: boolean
  roomName: string
  cityName: string
}
export type Edition = { world: World; version: number; saved: number; released: number; hasDraft: boolean }
