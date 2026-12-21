import { randomInt } from 'node:crypto'
import { z } from 'zod'
import { profiles } from '../app/content'
import { colors, type BoxView, type Paper } from '../app/thursday/types'
import { change, load } from './play-store'
import { Failure } from './store'

const week = z.string().regex(/^\d{4}-\d\d-\d\d$/)
export const request = z.discriminatedUnion('action', [
  z.object({ profile: z.string(), action: z.literal('peek') }),
  z.object({ profile: z.string(), action: z.literal('add'), id: z.string().uuid(),
    color: z.number().int().min(0).max(colors.length-1), text: z.string().trim().min(1).max(280) }),
  z.object({ profile: z.string(), action: z.literal('draw'), week }),
  z.object({ profile: z.string(), action: z.literal('done'), week, done: z.boolean() }),
]).refine(input => profiles.includes(input.profile))
const calendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
})
export function cairo(ms = Date.now()) {
  const parts = Object.fromEntries(calendar.formatToParts(ms).map(p => [p.type, p.value]))
  const day = parts.year + '-' + parts.month + '-' + parts.day
  const date = new Date(day + 'T00:00:00Z')
  const since = (date.getUTCDay() + 3) % 7
  const iso = (offset: number) => new Date(date.getTime() + offset * 86400000).toISOString().slice(0,10)
  return { day, week: iso(-since), thursday: since === 0, next: iso(7 - since) }
}

type Box = {
  papers: Paper[]
  week: string
  picks: Record<string, Paper & { done: boolean }>
  recent: string[]
}
const empty = (): Box => ({ week:'', papers:[], picks:{}, recent:[] })
export async function box(input: z.infer<typeof request>): Promise<BoxView> {
  const me = input.profile
  const other = profiles.find(p => p !== me)!
  const row = input.action === 'peek' ? (await load('thursday', empty))! :
    await change('thursday', empty, (d) => {
      // Re-check the date and the draw on each revision retry. The browser supplies no clock.
      const now = cairo()
      if (input.action === 'add') {
        if (d.recent.includes(input.id)) return
        if (d.papers.length >= 200) throw new Failure('The box is full. Draw before adding more.', 409)
        d.papers.push({ color:input.color, text:input.text })
        d.recent = [input.id, ...d.recent.slice(0,255)]
        return
      }
      if (input.week !== now.week) throw new Failure('A new week started. Reopen the box.',409)
      if (input.action === 'draw') {
        if (!now.thursday) throw new Failure('Draws open on Thursday, Cairo time.',409)
        if (d.week !== now.week) {
          d.week = now.week
          d.picks = {}
        }
        if (d.picks[me]) return
        if (!d.papers.length) throw new Failure('No slips left. Add another note first.',409)
        const [picked] = d.papers.splice(randomInt(d.papers.length),1)
        d.picks[me] = { ...picked, done:false }
      } else {
        if (d.week !== now.week || !d.picks[me]) throw new Failure('No slip for this week.',409)
        d.picks[me].done = input.done
      }
    })
  const now = cairo()
  const picks = row.doc.week === now.week ? row.doc.picks : {}
  return { rev:row.rev, ...now, papers:row.doc.papers.map(s => s.color), mine:picks[me] || null,
    otherPicked:!!picks[other] }
}
