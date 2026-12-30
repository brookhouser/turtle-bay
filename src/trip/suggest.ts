import { weekdayIndex } from './dates'
import { LONG_DAY_MILES, nightTotal, routeStops, schedule } from './plan'
import type { Leg, TripIdea, TripState, TripStop } from './types'
import { WEEKDAYS } from './types'

export type Suggestion = {
  id: string
  title: string
  detail: string
  verified: boolean
  date: string | null
}

export function suggestions(state: TripState, legs: Map<string, Leg>): Suggestion[] {
  const found: Suggestion[] = []
  const nights = nightTotal(state.stops)
  if (nights < state.meta.targetMin || nights > state.meta.targetMax) {
    const locked = routeStops(state.stops).filter((stop) => stop.fixedNights != null)
    const lockText = locked.length
      ? ` ${locked.map((stop) => `${stop.name} stays at ${stop.fixedNights}`).join('. ')}.`
      : ''
    found.push({
      id: 'nights-target',
      title: 'Night count is outside the target',
      detail: `${nights} nights are on the route. The target is ${state.meta.targetMin} to ${state.meta.targetMax}.${lockText}`,
      verified: true,
      date: null,
    })
  }

  const planned = schedule(state.stops, state.meta.startDate)
  const days = new Map<string, TripStop[]>()
  for (const stop of planned) {
    const list = days.get(stop.arrive) ?? []
    list.push(stop)
    days.set(stop.arrive, list)
  }

  for (const [date, dayStops] of days) {
    let miles = 0
    let hours = 0
    for (let index = 0; index < planned.length - 1; index += 1) {
      const from = planned[index]
      const to = planned[index + 1]
      if (!from || !to || to.arrive !== date) continue
      const leg = legs.get(`${from.id}>${to.id}`)
      if (!leg) continue
      miles += leg.miles
      hours += leg.hours
    }
    if (miles >= LONG_DAY_MILES || hours >= 6.5) {
      const names = dayStops.map((stop) => stop.name).join(', ')
      const helper = state.ideas.find((idea) => idea.status === 'open' && idea.insertAfterId && dayStops.some((stop) => stop.id === idea.insertAfterId))
      found.push({
        id: `long-${date}`,
        title: 'Long driving day',
        detail: `${Math.round(miles)} miles and about ${Math.round(hours * 10) / 10} hours land on ${names}.${helper ? ` ${helper.title} is on the ideas board if you want to split a nearby drive.` : ''}`,
        verified: [...legs.values()].some((leg) => leg.source === 'road'),
        date,
      })
    }
  }

  for (const stop of planned) {
    for (const day of stop.visitDays) {
      if (stop.closedWeekdays.includes(weekdayIndex(day))) {
        found.push({
          id: `closed-${stop.id}-${day}`,
          title: `${stop.name} lands on a closed day`,
          detail: `${stop.name} is planned for ${WEEKDAYS[weekdayIndex(day)]}. ${stop.hoursNote || 'Check the hours before locking that day.'}`,
          verified: Boolean(stop.hoursNote),
          date: day,
        })
      } else if (stop.hoursNote && day === stop.arrive) {
        found.push({
          id: `hours-${stop.id}`,
          title: `${stop.name} hours`,
          detail: stop.hoursNote,
          verified: false,
          date: day,
        })
      }
    }
  }

  for (const stop of state.stops.filter((item) => item.optional && !item.included)) {
    found.push({
      id: `maybe-${stop.id}`,
      title: `${stop.name} is still a maybe`,
      detail: stop.notes || 'This stop is not on the route yet.',
      verified: true,
      date: null,
    })
  }

  return found.filter((item) => !state.meta.dismissed.includes(item.id))
}

export function previewSketch(stops: TripStop[], ideas: TripIdea[], sketchIdeaIds: string[]): TripStop[] {
  let next = stops.map((stop) => ({ ...stop }))
  for (const ideaId of sketchIdeaIds) {
    const idea = ideas.find((item) => item.id === ideaId)
    if (!idea || next.some((stop) => stop.id === `from-${idea.id}`)) continue
    next = insertIdea(next, idea)
  }
  return next
}

export function insertIdea(stops: TripStop[], idea: TripIdea): TripStop[] {
  const ordered = stops.slice().sort((a, b) => a.order - b.order)
  const after = idea.insertAfterId ? ordered.findIndex((stop) => stop.id === idea.insertAfterId) : ordered.length - 1
  const index = after < 0 ? ordered.length - 1 : after
  const anchor = ordered[index]
  const order = anchor ? anchor.order + 0.5 : ordered.length + 1
  const added: TripStop = {
    id: `from-${idea.id}`,
    order,
    name: idea.title,
    location: idea.location,
    state: idea.state,
    lat: idea.lat,
    lng: idea.lng,
    type: idea.kind,
    nights: idea.nights,
    notes: idea.notes,
    links: [...idea.links],
    closedWeekdays: [...idea.closedWeekdays],
    status: 'idea',
    optional: false,
    included: true,
    fixedNights: null,
    hoursNote: idea.hoursNote,
    updatedAt: Date.now(),
    updatedBy: 'preview',
  }
  return [...ordered, added]
    .sort((a, b) => a.order - b.order)
    .map((stop, position) => ({ ...stop, order: position + 1 }))
}
