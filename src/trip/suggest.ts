import { nightTotal, routeStops, schedule } from './plan'
import type { Leg, TripIdea, TripState, TripStop } from './types'
import { weekdayIndex } from './dates'
import { WEEKDAYS } from './types'

export type Suggestion = {
  id: string
  title: string
  detail: string
  verified: boolean
}

function legMiles(legs: Map<string, Leg>, fromId: string, toId: string): number | null {
  return legs.get(`${fromId}>${toId}`)?.miles ?? null
}

function pathMiles(stops: TripStop[], legs: Map<string, Leg>, ids: string[]): { miles: number; known: boolean } {
  let miles = 0
  for (let index = 0; index < ids.length - 1; index += 1) {
    const from = stops.find((stop) => stop.id === ids[index])
    const to = stops.find((stop) => stop.id === ids[index + 1])
    if (!from || !to) return { miles: 0, known: false }
    const direct = legMiles(legs, from.id, to.id)
    if (direct == null) return { miles: 0, known: false }
    miles += direct
  }
  return { miles, known: true }
}

export function suggestions(state: TripState, legs: Map<string, Leg>): Suggestion[] {
  const stops = routeStops(state.stops)
  const ids = stops.map((stop) => stop.id)
  const found: Suggestion[] = []
  const nights = nightTotal(state.stops)
  if (nights < state.meta.targetMin || nights > state.meta.targetMax) {
    found.push({
      id: 'nights-target',
      title: 'Night count is outside the target',
      detail: `${nights} nights are on the route. The target is ${state.meta.targetMin} to ${state.meta.targetMax}. Brunswick, Tilghman Island, and Cary stay at 2 nights each unless a parent changes that.`,
      verified: true,
    })
  }

  if (ids.includes('tonopah') && ids.includes('bonneville') && ids.includes('denver')) {
    const via = pathMiles(stops, legs, ['tonopah', 'bonneville', 'denver'])
    found.push({
      id: 'bonneville-pull',
      title: 'Bonneville pulls the drive north',
      detail: via.known
        ? `Tonopah to Denver by way of Bonneville is about ${via.miles} road miles. Bonneville sits off I-80, while the Denver note plans on I-70. Moab is on the ideas board if the family wants the I-70 line.`
        : 'Tonopah to Denver by way of Bonneville is a long day, and Bonneville pulls north to I-80 while the Denver note plans on I-70. Road miles are still loading.',
      verified: via.known,
    })
  }

  if (ids.includes('brunswick') && ids.includes('sac') && ids.includes('chicago')) {
    const via = pathMiles(stops, legs, ['brunswick', 'sac', 'chicago'])
    found.push({
      id: 'brunswick-chicago',
      title: 'Brunswick to Chicago is a long museum day',
      detail: via.known
        ? `Brunswick to Chicago by way of the museum is about ${via.miles} road miles. Iowa City is on the ideas board as a midpoint after the museum.`
        : 'Brunswick to Chicago by way of the museum is a long day. Road miles are still loading.',
      verified: via.known,
    })
  }

  if (ids.includes('chicago') && ids.includes('cedar-point')) {
    const chicago = stops.find((stop) => stop.id === 'chicago')
    const cedar = stops.find((stop) => stop.id === 'cedar-point')
    const miles = chicago && cedar ? legMiles(legs, 'chicago', 'cedar-point') : null
    const sameDay = chicago && cedar && schedule(state.stops, state.meta.startDate).find((stop) => stop.id === 'cedar-point')?.arrive
      === schedule(state.stops, state.meta.startDate).find((stop) => stop.id === 'chicago')?.leave
    if (sameDay) {
      found.push({
        id: 'chicago-cedar',
        title: 'Coaster day starts with a long drive',
        detail: miles == null
          ? 'Chicago to Cedar Point is a long drive before the coaster day. A Sandusky night is on the ideas board.'
          : `Chicago to Cedar Point is about ${miles} road miles, and on this plan that drive lands before the coaster day. A Sandusky night is on the ideas board.`,
        verified: miles != null,
      })
    }
  }

  const planned = schedule(state.stops, state.meta.startDate)
  for (const stop of planned) {
    for (const day of stop.visitDays) {
      if (!stop.closedWeekdays.includes(weekdayIndex(day))) continue
      found.push({
        id: `closed-${stop.id}-${day}`,
        title: `${stop.name} lands on a closed day`,
        detail: `${stop.name} is planned for ${WEEKDAYS[weekdayIndex(day)]}. ${stop.hoursNote || 'Check the hours before locking that day.'}`,
        verified: Boolean(stop.hoursNote),
      })
    }
  }

  const sac = planned.find((stop) => stop.id === 'sac')
  if (sac && sac.arrive > '2027-06-01') {
    found.push({
      id: 'sac-summer-hours',
      title: 'Museum summer hours are not posted',
      detail: `The visit is planned for ${sac.arrive}. The Tuesday closure is listed for winter hours through June 1, 2027. Summer 2027 hours are not posted, so the closed-day flag is only a winter rule.`,
      verified: true,
    })
  }

  const brunswick = planned.find((stop) => stop.id === 'brunswick')
  if (brunswick) {
    const monday = brunswick.visitDays.find((day) => weekdayIndex(day) === 1)
    found.push({
      id: 'ashfall-hours',
      title: 'Ashfall hours for 2027 are not posted',
      detail: monday
        ? `The Brunswick stay includes Monday ${monday}. Ashfall was closed Mondays in summer 2026. The official page says 2027 hours come when the park reopens in spring.`
        : 'Ashfall was closed Mondays in summer 2026. The official page says the park reopens in spring 2027, and 2027 hours are not posted. This stay does not currently include a Monday.',
      verified: false,
    })
  }

  return found.filter((item) => !state.meta.dismissed.includes(item.id))
}

export function previewLongerPlan(stops: TripStop[], ideas: TripIdea[]): TripStop[] {
  const picks = ['idea-slc', 'idea-glenwood', 'idea-iowa-city', 'idea-sandusky']
  let next = stops.map((stop) => ({ ...stop }))
  for (const ideaId of picks) {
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
