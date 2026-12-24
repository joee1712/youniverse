export const collars = ['None', 'Rose bow', 'Blue bow', 'Gold bell'] as const
export const toys = ['Yarn', 'Mouse', 'Wand'] as const
export const prices = [0, 2, 4] as const
export type Care = 'feed' | 'water' | 'play'
export type Pet = {
  name: string
  food: number
  water: number
  joy: number
  updated: number
  accessory: number
  toy: number
  owned: number[]
  hearts: number
  rewardDay: string
  earned: string[]
  last?: { by: string; action: Care; at: number }
}
export function newPet(now: number): Pet {
  return {
    name: '',
    food: 70,
    water: 70,
    joy: 75,
    updated: now,
    accessory: 0,
    toy: 0,
    owned: [0],
    hearts: 0,
    rewardDay: '',
    earned: [],
  }
}
export function currentPet(p: Pet | undefined, now: number) {
  if (!p) return newPet(now)
  const hours = Math.floor(Math.max(0, now - p.updated) / 3600000)
  return {
    ...p,
    food: Math.max(0, p.food - hours * 3),
    water: Math.max(0, p.water - hours * 4),
    joy: Math.max(0, p.joy - hours * 2),
    updated: p.updated + hours * 3600000,
  }
}
export function happiness(p: Pet) {
  return Math.round((p.food + p.water + 2 * p.joy) / 4)
}
export function mood(p: Pet) {
  if (p.water < 25) return 'Thirsty'
  if (p.food < 25) return 'Hungry'
  if (p.joy < 35) return 'Wants to play'
  return happiness(p) >= 80 ? 'Purring' : happiness(p) >= 50 ? 'Content' : 'Sleepy'
}
