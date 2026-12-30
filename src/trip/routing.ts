import type { Leg, TripStop } from './types'
import { legKey } from './plan'

const ROAD_FACTOR = 1.3

export function haversineMiles(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (value: number) => (value * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function estimateLeg(from: TripStop, to: TripStop): Leg | null {
  if (from.lat == null || from.lng == null || to.lat == null || to.lng == null) return null
  const miles = haversineMiles({ lat: from.lat, lng: from.lng }, { lat: to.lat, lng: to.lng }) * ROAD_FACTOR
  return {
    fromId: from.id,
    toId: to.id,
    miles: Math.round(miles),
    hours: Math.round((miles / 55) * 10) / 10,
    source: 'estimate',
  }
}

async function roadLeg(from: TripStop, to: TripStop): Promise<Leg | null> {
  if (from.lat == null || from.lng == null || to.lat == null || to.lng == null) return null
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=false`
  const response = await fetch(url)
  if (!response.ok) return null
  const data = (await response.json()) as { code?: string; routes?: { distance: number; duration: number }[] }
  const route = data.routes?.[0]
  if (data.code !== 'Ok' || !route) return null
  return {
    fromId: from.id,
    toId: to.id,
    miles: Math.round(route.distance / 1609.344),
    hours: Math.round((route.duration / 3600) * 10) / 10,
    source: 'road',
  }
}

export async function loadLegs(stops: TripStop[]): Promise<Map<string, Leg>> {
  const legs = new Map<string, Leg>()
  for (let index = 0; index < stops.length - 1; index += 1) {
    const from = stops[index]
    const to = stops[index + 1]
    let leg: Leg | null = null
    try {
      leg = await roadLeg(from, to)
    } catch {
      leg = null
    }
    if (!leg) leg = estimateLeg(from, to)
    if (leg) legs.set(legKey(from.id, to.id), leg)
  }
  return legs
}

export function fallbackLegs(stops: TripStop[]): Map<string, Leg> {
  const legs = new Map<string, Leg>()
  for (let index = 0; index < stops.length - 1; index += 1) {
    const leg = estimateLeg(stops[index], stops[index + 1])
    if (leg) legs.set(legKey(stops[index].id, stops[index + 1].id), leg)
  }
  return legs
}
