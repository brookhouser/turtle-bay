import type { BingoCell, CheckItem, TripIdea, TripMeta, TripState, TripStop } from './types'

const STAMP = 0

function stop(partial: Omit<TripStop, 'updatedAt' | 'updatedBy' | 'links' | 'closedWeekdays' | 'hoursNote' | 'fixedNights' | 'optional' | 'included' | 'status'> & Partial<TripStop>): TripStop {
  return {
    links: [],
    closedWeekdays: [],
    hoursNote: '',
    fixedNights: null,
    optional: false,
    included: true,
    status: 'planned',
    updatedAt: STAMP,
    updatedBy: 'seed',
    ...partial,
  }
}

export const SAMPLE_META: TripMeta = {
  title: 'Sample lake loop',
  startDate: '2026-07-10',
  vehicle: 'Sample electric truck',
  chargeRangeMiles: 220,
  targetMin: 4,
  targetMax: 6,
  sketchIdeaIds: ['idea-berry-farm'],
  seeded: true,
  dismissed: [],
  updatedAt: STAMP,
  updatedBy: 'seed',
}

export const SAMPLE_STOPS: TripStop[] = [
  stop({ id: 'sample-home', order: 1, name: 'Home base', location: 'Sample City, CA', state: 'CA', lat: 36.6, lng: -121.8, type: 'start', nights: 0, notes: 'Fictional start for demo mode.' }),
  stop({ id: 'sample-pine', order: 2, name: 'Pine Camp', location: 'Pine Camp, CA', state: 'CA', lat: 37.4, lng: -120.6, type: 'overnight', nights: 1, notes: 'First pretend overnight.' }),
  stop({ id: 'sample-ridge', order: 3, name: 'Ridge Lookout', location: 'Ridge Lookout, NV', state: 'NV', lat: 38.5, lng: -119.2, type: 'attraction', nights: 0, notes: 'A pretend viewpoint.', closedWeekdays: [6], hoursNote: 'Sample hours: closed Saturday.' }),
  stop({ id: 'sample-harbor', order: 4, name: 'Harbor Town', location: 'Harbor Town, NV', state: 'NV', lat: 39.1, lng: -119.8, type: 'overnight', nights: 2, fixedNights: 2, notes: 'Sample stay locked at 2 nights.' }),
  stop({ id: 'sample-finish', order: 5, name: 'Maybe finish', location: 'Finish Town, NV', state: 'NV', lat: 39.4, lng: -119.4, type: 'finish', nights: 0, optional: true, included: false, status: 'maybe', notes: 'Optional sample finish.' }),
]

export const SAMPLE_IDEAS: TripIdea[] = [
  {
    id: 'idea-berry-farm',
    title: 'Berry farm night',
    location: 'Berry Farm, CA',
    state: 'CA',
    lat: 37.1,
    lng: -121.1,
    kind: 'overnight',
    nights: 1,
    notes: 'A pretend extra night the family can vote on.',
    links: [],
    closedWeekdays: [],
    hoursNote: '',
    insertAfterId: 'sample-home',
    votes: {},
    status: 'open',
    updatedAt: STAMP,
    updatedBy: 'seed',
  },
]

export const SAMPLE_CHECKS: CheckItem[] = [
  { id: 'sample-check-snacks', text: 'Pack pretend car snacks', done: false, updatedAt: STAMP, updatedBy: 'seed' },
  { id: 'sample-check-map', text: 'Circle a sample swimming hole', done: false, updatedAt: STAMP, updatedBy: 'seed' },
]

export const SAMPLE_BINGO: BingoCell[] = [
  'Sample state sign',
  'Picnic lunch',
  'Silly car song',
  'Wave at a train',
].map((text, index) => ({ id: `sample-bingo-${index + 1}`, text, done: false, updatedAt: STAMP, updatedBy: 'seed' }))

export function seedState(): TripState {
  return {
    meta: { ...SAMPLE_META, dismissed: [], sketchIdeaIds: [...SAMPLE_META.sketchIdeaIds] },
    stops: SAMPLE_STOPS.map((item) => ({ ...item, links: [...item.links], closedWeekdays: [...item.closedWeekdays] })),
    ideas: SAMPLE_IDEAS.map((item) => ({ ...item, links: [...item.links], votes: { ...item.votes } })),
    comments: [],
    checks: SAMPLE_CHECKS.map((item) => ({ ...item })),
    bingo: SAMPLE_BINGO.map((item) => ({ ...item })),
  }
}

export function parseTripImport(raw: unknown): TripState {
  if (!raw || typeof raw !== 'object') throw new Error('That file is not a trip.')
  const data = raw as Partial<TripState>
  if (!data.meta || !Array.isArray(data.stops) || !Array.isArray(data.ideas) || !Array.isArray(data.checks) || !Array.isArray(data.bingo)) {
    throw new Error('That file is missing trip lists.')
  }
  return {
    meta: {
      ...data.meta,
      chargeRangeMiles: data.meta.chargeRangeMiles || 300,
      sketchIdeaIds: data.meta.sketchIdeaIds ?? [],
      dismissed: data.meta.dismissed ?? [],
      seeded: true,
    },
    stops: data.stops,
    ideas: data.ideas,
    comments: Array.isArray(data.comments) ? data.comments : [],
    checks: data.checks,
    bingo: data.bingo,
  }
}
