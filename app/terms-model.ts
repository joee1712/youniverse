export type Ink = [number, number][][]
export type Autograph = { at: number; ink: Ink }
export type Agreement = { version: number; clauses: string[]; signatures: Record<string, Autograph> }
export const maxPoints = 900
export const maxLines = 32
export const maxClauses = 8
export const maxChars = 140
export const signedOn = (date: number) =>
  new Date(date).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Cairo',
  })
