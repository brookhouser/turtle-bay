import { addDays, weekdayIndex } from './dates'
import type { Leg, TripStop } from './types'
import { WEEKDAYS } from './types'

export const LONG_DAY_MILES = 350
export const LONG_DAY_HOURS = 6.5
export const CHARGE_RANGE_MILES = 300

export type ScheduledStop = TripStop & {
  arrive: string
  leave: string
  visitDays: string[]
}

export type DayPlan = {
  date: string
  stops: ScheduledStop[]
  miles: number
  hours: number
  source: 'road' | 'estimate' | 'mixed' | 'none'
  charges: number
  longDay: boolean
  closed: string[]
}

export function routeStops(stops: TripStop[]): TripStop[] {
  return stops
    .filter((stop) => stop.included)
    .slice()
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
}

export function nightTotal(stops: TripStop[]): number {
  return routeStops(stops).reduce((sum, stop) => sum + Math.max(0, stop.nights), 0)
}

export function schedule(stops: TripStop[], startDate: string): ScheduledStop[] {
  let cursor = startDate
  return routeStops(stops).map((stop) => {
    const arrive = cursor
    const nights = Math.max(0, stop.nights)
    const visitDays = nights === 0 ? [arrive] : Array.from({ length: nights }, (_, index) => addDays(arrive, index))
    const leave = addDays(arrive, nights)
    cursor = leave
    return { ...stop, arrive, leave, visitDays }
  })
}

export function statesCrossed(stops: TripStop[]): string[] {
  const seen: string[] = []
  for (const stop of routeStops(stops)) {
    if (stop.state && !seen.includes(stop.state)) seen.push(stop.state)
  }
  return seen
}

export function chargeEstimate(miles: number, rangeMiles = CHARGE_RANGE_MILES): number {
  const range = rangeMiles > 0 ? rangeMiles : CHARGE_RANGE_MILES
  if (miles <= range) return 0
  return Math.ceil(miles / range) - 1
}

export function legKey(fromId: string, toId: string): string {
  return `${fromId}>${toId}`
}

export function buildDays(scheduled: ScheduledStop[], legs: Map<string, Leg>, rangeMiles = CHARGE_RANGE_MILES): DayPlan[] {
  const byDate = new Map<string, ScheduledStop[]>()
  for (const stop of scheduled) {
    const list = byDate.get(stop.arrive) ?? []
    list.push(stop)
    byDate.set(stop.arrive, list)
  }
  const dates = [...byDate.keys()].sort()
  return dates.map((date) => {
    const dayStops = byDate.get(date) ?? []
    let miles = 0
    let hours = 0
    const sources = new Set<Leg['source']>()
    for (let index = 0; index < scheduled.length - 1; index += 1) {
      const from = scheduled[index]
      const to = scheduled[index + 1]
      if (to.arrive !== date) continue
      const leg = legs.get(legKey(from.id, to.id))
      if (!leg) continue
      miles += leg.miles
      hours += leg.hours
      sources.add(leg.source)
    }
    const closed: string[] = []
    for (const stop of scheduled) {
      if (!stop.visitDays.includes(date)) continue
      const day = weekdayIndex(date)
      if (stop.closedWeekdays.includes(day)) {
        closed.push(`${stop.name} is marked closed on ${WEEKDAYS[day]}.`)
      }
    }
    const source = sources.size === 0 ? 'none' : sources.size === 1 ? [...sources][0] : 'mixed'
    return {
      date,
      stops: dayStops,
      miles: Math.round(miles),
      hours: Math.round(hours * 10) / 10,
      source,
      charges: chargeEstimate(miles, rangeMiles),
      longDay: miles >= LONG_DAY_MILES || hours >= LONG_DAY_HOURS,
      closed,
    }
  })
}

export function targetCompare(nights: number, min: number, max: number): string {
  if (nights < min) return `${nights} nights planned. That is ${min - nights} short of the ${min} to ${max} night target.`
  if (nights > max) return `${nights} nights planned. That is ${nights - max} over the ${min} to ${max} night target.`
  return `${nights} nights planned. That sits inside the ${min} to ${max} night target.`
}
