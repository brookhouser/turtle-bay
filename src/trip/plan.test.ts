import { describe, expect, it } from 'vitest'
import { tripPerson } from './access'
import { nightTotal, schedule, statesCrossed, targetCompare } from './plan'
import { seedState } from './seed'
import { insertIdea, previewLongerPlan, suggestions } from './suggest'
import type { KidProfile } from '../types'

describe('road trip plan', () => {
  it('seeds Kevin’s route with the fixed stays and leaves Nashville optional', () => {
    const state = seedState()
    const nights = nightTotal(state.stops)
    expect(nights).toBe(11)
    expect(state.stops.find((stop) => stop.id === 'brunswick')?.nights).toBe(2)
    expect(state.stops.find((stop) => stop.id === 'tilghman')?.nights).toBe(2)
    expect(state.stops.find((stop) => stop.id === 'cary')?.nights).toBe(2)
    expect(state.stops.find((stop) => stop.id === 'nashville')?.included).toBe(false)
    expect(state.stops.find((stop) => stop.id === 'home')?.location).toBe('Salinas, CA')
    expect(state.stops.find((stop) => stop.id === 'truckee')?.location).toBe('Truckee, CA')
    expect(JSON.stringify(state)).not.toMatch(/\d{2,5}\s+\w+\s+(Street|St|Avenue|Ave|Road|Rd)/)
  })

  it('dates the seed from Saturday May 29, 2027', () => {
    const planned = schedule(seedState().stops, '2027-05-29')
    expect(planned[0]?.arrive).toBe('2027-05-29')
    expect(planned.find((stop) => stop.id === 'truckee')?.arrive).toBe('2027-05-29')
    expect(planned.find((stop) => stop.id === 'tonopah')?.arrive).toBe('2027-05-30')
    expect(planned.find((stop) => stop.id === 'brunswick')?.arrive).toBe('2027-06-01')
    expect(planned.find((stop) => stop.id === 'sac')?.arrive).toBe('2027-06-03')
    expect(planned.find((stop) => stop.id === 'fallingwater')?.arrive).toBe('2027-06-05')
    expect(planned.find((stop) => stop.id === 'cary')?.leave).toBe('2027-06-09')
    expect(statesCrossed(seedState().stops)).toContain('NE')
  })

  it('compares nights with the editable target and previews extra nights without changing the seed', () => {
    const state = seedState()
    expect(targetCompare(11, 14, 16)).toContain('3 short')
    const preview = previewLongerPlan(state.stops, state.ideas)
    expect(nightTotal(preview)).toBe(15)
    expect(nightTotal(state.stops)).toBe(11)
    const withIdea = insertIdea(state.stops, state.ideas[0]!)
    expect(withIdea.some((stop) => stop.id === 'from-idea-park-city')).toBe(true)
  })

  it('surfaces the known long drives and unverified hours', () => {
    const state = seedState()
    const legs = new Map([
      ['tonopah>bonneville', { fromId: 'tonopah', toId: 'bonneville', miles: 298, hours: 5.6, source: 'road' as const }],
      ['bonneville>denver', { fromId: 'bonneville', toId: 'denver', miles: 641, hours: 11, source: 'road' as const }],
      ['brunswick>sac', { fromId: 'brunswick', toId: 'sac', miles: 158, hours: 3.2, source: 'road' as const }],
      ['sac>chicago', { fromId: 'sac', toId: 'chicago', miles: 496, hours: 9.1, source: 'road' as const }],
      ['chicago>cedar-point', { fromId: 'chicago', toId: 'cedar-point', miles: 296, hours: 5.7, source: 'road' as const }],
    ])
    const found = suggestions(state, legs)
    expect(found.some((item) => item.id === 'bonneville-pull' && item.detail.includes('939'))).toBe(true)
    expect(found.some((item) => item.id === 'brunswick-chicago' && item.detail.includes('654'))).toBe(true)
    expect(found.some((item) => item.id === 'chicago-cedar' && item.detail.includes('296'))).toBe(true)
    expect(found.some((item) => item.id === 'sac-summer-hours')).toBe(true)
    expect(found.some((item) => item.id === 'ashfall-hours' && item.verified === false)).toBe(true)
  })

  it('lets only the four family members open the planner', () => {
    const wally = { nickname: 'Chumabagog', googleEmail: '', turtle: { name: 'Jeff' } } as KidProfile
    const guest = { nickname: 'Guest', googleEmail: '', turtle: { name: 'Pip' } } as KidProfile
    expect(tripPerson({ role: 'parent', email: 'brookhouser@gmail.com' }, null)).toBe('kevin')
    expect(tripPerson({ role: 'parent', email: 'bbrookhouser@gmail.com' }, null)).toBe('beth')
    expect(tripPerson({ role: 'kid', kidId: 'sam' }, { nickname: 'Sam', googleEmail: 'sambrookhouser@gmail.com', turtle: { name: 'Sam' } } as KidProfile)).toBe('sam')
    expect(tripPerson({ role: 'kid', kidId: 'wally' }, wally)).toBe('wally')
    expect(tripPerson({ role: 'kid', kidId: 'guest' }, guest)).toBe(null)
    expect(tripPerson({ role: 'parent', email: 'other@example.com' }, null)).toBe(null)
  })
})
