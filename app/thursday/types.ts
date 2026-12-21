export const colors = ['#ffe489', '#ffb8c7', '#a4e7d3', '#d0bbff', '#aadaff'] as const
export type Paper = { text: string; color: number }
export type BoxView = {
  rev: number
  day: string
  week: string
  thursday: boolean
  next: string
  papers: number[]
  mine: (Paper & { done: boolean }) | null
  otherPicked: boolean
}
export type Action =
  | { action: 'peek' }
  | { action: 'add'; id: string; text: string; color: number }
  | { action: 'draw'; week: string }
  | { action: 'done'; week: string; done: boolean }
