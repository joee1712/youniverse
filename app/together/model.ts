export type Look = {
  hair: number
  tint: number
  skin: number
  top: number
  style: number
  hat: number
  visible: boolean
}
export type Note = { id: number; by: string; body: string; color: number }
export type Star = {
  id: number
  by: string
  title: string
  body: string
  photo: number | null
  place: number
  date: string
}
export type Plant = {
  id: number
  slot: number
  kind: number
  by: string
  count: number
  days: Record<string, string>
}
export type Round = { id: number; by: string; question: string; answers: Record<string, string> }
export type Life = {
  pet?: import('../daily/pet-model').Pet
  notes: Note[]
  stars: Star[]
  plots: Plant[]
  looks: Record<string, Look>
  drinks: Record<string, number>
  round?: Round
}
export type Snapshot = Life & { here: string[]; today: string }
export const emptyLife = (): Life => ({ notes: [], stars: [], plots: [], looks: {}, drinks: {} })
export const basicLook = (i: number): Look => ({
  hair: i ? 1 : 0,
  tint: i ? 1 : 0,
  skin: 1,
  top: i ? 0 : 2,
  style: i ? 1 : 0,
  hat: i ? 1 : 0,
  visible: true,
})
export const drinks = ['Latte', 'Tea', 'Cocoa', 'Lemonade', 'Espresso']
export const seeds = ['Tulip', 'Daisy', 'Sunflower']
export const pages = ['box', 'light', 'notes', 'closet', 'hug', 'cafe', 'garden', 'sky'] as const
export type Page = (typeof pages)[number] | 'draw' | 'time' | 'terms'
export const titles: Record<Page, string> = {
  box: 'Thursday Box',
  draw: 'Draw Together',
  light: 'Room mood',
  notes: 'Sticky Notes',
  closet: 'Our Wardrobe',
  hug: 'Virtual Hug',
  cafe: 'Our Café',
  garden: 'Our Garden',
  sky: 'Observatory',
  time: 'Our Time',
  terms: 'Terms & Conditions',
}
export type Intent = { kind: string; [key: string]: unknown }
export const roomTTL = 18000
export const dayInCairo = (now: number) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
