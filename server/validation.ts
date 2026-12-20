import { z } from 'zod'
import { room, city, type World } from '../app/world'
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
const optional = z.union([z.literal(''), path])
const pos = z.number().min(0).max(100)
function spots(list: typeof room) {
  return z
    .array(z.tuple([z.string(), pos, pos, pos, pos, pos, pos], z.boolean()))
    .length(list.length)
    .refine((v) => v.every((s, i) => s[0] === list[i][0] && s.length <= 8))
}
const schema = z.object({
  room: spots(room),
  city: spots(city),
  scenes: z.object({ room: path, mobile: path, city: path, town: path }),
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
