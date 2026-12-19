import { labels } from '../app/content'
import { room, city, type World } from '../app/world'
import { pictures, picture, letters, base, movies } from './original'
export const defaults: World = {
  room,
  city,
  scenes: { room: '/room.webp', city: '/city.webp', mobile: '/mobile.webp', town: '/town.webp' },
  music: '/dusk.mp3',
  track: 'Dusk by the sea',
  photos: pictures.map((p) => ({ ...p, src: picture(p.file) })),
  films: movies.map((m) => ({ ...m, src: base + m.src, poster: base + m.poster })),
  letters,
  gifts: [],
  pins: [
    {
      id: -1,
      title: 'El Alamein',
      lat: 30.83333,
      lng: 28.95,
      note: pictures.find((p) => p.file === 47)!.caption,
      photo: 47,
      stamp: '',
    },
  ],
  names: ['Youssey', 'Noney'],
  notify: [true, true],
  paused: false,
  roomName: labels.home,
  cityName: labels.town,
}
