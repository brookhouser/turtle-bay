export type StopType = 'start' | 'overnight' | 'attraction' | 'food' | 'charging' | 'finish'
export type StopStatus = 'idea' | 'planned' | 'booked' | 'maybe'
export type PersonKey = 'kevin' | 'beth' | 'sam' | 'wally'

export type TripStop = {
  id: string
  order: number
  name: string
  location: string
  state: string
  lat: number | null
  lng: number | null
  type: StopType
  nights: number
  notes: string
  links: string[]
  closedWeekdays: number[]
  status: StopStatus
  optional: boolean
  included: boolean
  fixedNights: number | null
  hoursNote: string
  updatedAt: number
  updatedBy: string
}

export type TripIdea = {
  id: string
  title: string
  location: string
  state: string
  lat: number | null
  lng: number | null
  kind: StopType
  nights: number
  notes: string
  links: string[]
  closedWeekdays: number[]
  hoursNote: string
  insertAfterId: string | null
  votes: Partial<Record<PersonKey, boolean>>
  status: 'open' | 'promoted' | 'dismissed'
  updatedAt: number
  updatedBy: string
}

export type TripComment = {
  id: string
  stopId: string
  author: PersonKey
  text: string
  createdAt: number
}

export type CheckItem = {
  id: string
  text: string
  done: boolean
  updatedAt: number
  updatedBy: string
}

export type BingoCell = {
  id: string
  text: string
  done: boolean
  updatedAt: number
  updatedBy: string
}

export type TripMeta = {
  title: string
  startDate: string
  vehicle: string
  targetMin: number
  targetMax: number
  chargeRangeMiles: number
  sketchIdeaIds: string[]
  seeded: boolean
  dismissed: string[]
  updatedAt: number
  updatedBy: string
}

export type TripState = {
  meta: TripMeta
  stops: TripStop[]
  ideas: TripIdea[]
  comments: TripComment[]
  checks: CheckItem[]
  bingo: BingoCell[]
}

export type Leg = {
  fromId: string
  toId: string
  miles: number
  hours: number
  source: 'road' | 'estimate'
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const PEOPLE: { key: PersonKey; name: string }[] = [
  { key: 'kevin', name: 'Kevin' },
  { key: 'beth', name: 'Beth' },
  { key: 'sam', name: 'Sam' },
  { key: 'wally', name: 'Wally' },
]
