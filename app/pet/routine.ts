// Foot positions in the two drawings. Keep the floor path clear of the radio and easel.
type Place = 'bed' | 'landing' | 'left' | 'right'
export type PetState = {
  at: Place
  pose: 'nap' | 'sit' | 'walk' | 'jump'
  delay: number
  right?: boolean
  rested?: boolean
}
export const start: PetState = { at: 'bed', pose: 'nap', delay: 7500 }
export const floor = {
  landing: [49, 82, 49, 64.5],
  left: [27, 82, 34, 64.5],
  right: [71, 82, 65, 64.5],
}
const between = (min: number, max: number) => Math.round(min + Math.random() * (max - min))
export function wake(s: PetState): PetState {
  if (s.pose === 'walk' || s.pose === 'jump') return s
  return { at: s.at, pose: 'sit', rested: true, delay: between(3000, 5600) }
}
export function advance(s: PetState, mobile: boolean, roam: boolean): PetState {
  if (!roam) return { at: s.at, pose: s.pose === 'nap' ? 'sit' : 'nap', delay: between(9500, 23000) }
  if (s.pose === 'nap') return wake(s)
  if (s.pose === 'jump' && s.at === 'landing') {
    const right = Math.random() > 0.5
    return { at: right ? 'right' : 'left', pose: 'walk', right, delay: mobile ? 1150 : 2050 }
  }
  if (s.pose === 'jump' || (s.pose === 'walk' && s.at !== 'landing'))
    return { at: s.at, pose: 'sit', delay: between(1700, 4700) }
  if (s.at === 'landing') return { at: 'bed', pose: 'jump', delay: 670 }
  if (!s.rested) return { at: s.at, pose: 'nap', delay: between(9000, 24500) }
  if (s.at === 'bed') return { at: 'landing', pose: 'jump', delay: 600, right: true }
  const cross = Math.random() < 0.38
  const right = s.at === 'left'
  return { at: cross ? (right ? 'right' : 'left') : 'landing', pose: 'walk', right,
    delay: (mobile ? 1150 : 2050) * (cross ? 2 : 1) }
}
export function nextVoice(last: number) {
  return last < 0 ? between(0, 4) : (last + 1 + Math.floor(Math.random() * 4)) % 5
}
