import { z } from 'zod'
import { validPlaylist, anghami } from '../app/radio/shared'
import type { World } from '../app/world'
import { room, city } from '../app/scene-map'
const text = z.string().trim().min(1).max(140)
const path = z
  .string()
  .max(2048)
  .refine(
    (s) =>
      /^\/(room.webp|mobile.webp|city.webp|town.webp|dusk.mp3)$/.test(s) ||
      /^\/api\/media\?id=[a-f0-9-]{36}\.[a-z0-9]{2,5}$/.test(s) ||
      (/^https:\/\//.test(s) && URL.canParse(s)),
  )
const background = z.union([path, z.string().regex(/^\/youniverse\/(room|mobile|city|town|paws-room|paws-mobile)\.webp$/)])
const optional = z.union([z.literal(''), path])
const pos = z.number().min(0).max(100)
function spots(list: typeof room) {
  return z
    .array(z.tuple([z.string(), pos, pos, pos, pos, pos, pos], z.boolean()))
    .length(list.length)
    .refine((v) => v.every((s, i) => s[0] === list[i][0] && s.length <= 8))
}
const schema = z.object({
  anniversary: z.iso.date().optional(),
  radio: z.object({
    title: text.max(70),
    playlist: z.string().trim().max(2048).refine(validPlaylist),
    voice: z.boolean(),
    seconds: z.number().int().refine(v => [10,20,30,45,60].includes(v)),
    tracks: z.array(z.object({ name: text, src: path.refine(s => !anghami(s) &&
      (s === '/dusk.mp3' || /^https:\/\//.test(s) || /\.(mp3|m4a|ogg|wav)$/.test(s))) }))
      .max(40).refine(list => new Set(list.map(t => t.src)).size === list.length),
  }).optional(),
  room: spots(room),
  city: spots(city),
  scenes: z.object({ room: background, mobile: background, city: background, town: background }),
  music: path,
  track: text,
  photos: z
    .array(z.object({ file: z.number().int().positive(), caption: z.string().max(500), src: path }))
    .max(500),
  films: z.array(z.object({ name: text, src: path, poster: optional })).max(80),
  letters: z.array(z.tuple([text, z.string().trim().min(1).max(8000)])).max(120),
  pins: z
    .array(
      z.object({
        id: z.number().int().negative(),
        title: text,
        note: z.string().max(500),
        lat: z.number().min(-85).max(85),
        lng: z.number().min(-180).max(180),
        photo: z.number().int().positive().nullable(),
        stamp: z.string().max(10),
      }),
    )
    .max(300),
  gifts: z
    .array(
      z.object({
        title: text,
        note: z.string().max(6000),
        image: optional,
        when: z.string().refine((x) => !x || Number.isFinite(Date.parse(x))),
      }),
    )
    .max(100),
  names: z.array(z.string().trim().max(22)).length(2),
  notify: z.array(z.boolean()).length(2),
  paused: z.boolean(),
  roomName: text.max(40),
  cityName: text.max(40),
})
export function parseWorld(val: unknown) {
  const out = schema.safeParse(val)
  if (!out.success) return { error: out.error.issues[0].path.join(' · ') }
  return { world: out.data as unknown as World }
}
