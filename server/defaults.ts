import { labels } from '../app/content'
import { room, city, type World } from '../app/world'
import { pictures, picture, letters, base, movies } from './original'
export const defaults: World = {
  room,
  city,
  scenes: { room: '/room.webp', city: '/city.webp', mobile: '/mobile.webp', town: '/town.webp' },
  music: '/dusk.mp3',
  track: 'Dusk by the sea',
  photos: [],
  films: [],
  letters: [],
  gifts: [],
  pins: [],

  names: ['', ''],

  notify: [true, true],
  paused: false,

  roomName: labels.home,
  cityName: labels.town,
}
