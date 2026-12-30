import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { tripPerson } from './access'
import { nightTotal, schedule, statesCrossed, targetCompare } from './plan'
import { parseTripImport, seedState } from './seed'
import { insertIdea, previewSketch, suggestions } from './suggest'
import type { KidProfile } from '../types'

describe('road trip plan', () => {
  it('uses a fictional sample trip in demo mode', () => {
    const state = seedState()
    expect(state.meta.title).toBe('Sample lake loop')
    expect(nightTotal(state.stops)).toBe(3)
    expect(state.stops.find((stop) => stop.id === 'sample-harbor')?.fixedNights).toBe(2)
    expect(state.stops.find((stop) => stop.id === 'sample-finish')?.included).toBe(false)
    expect(state.stops.every((stop) => stop.location.includes('Sample') || stop.location.includes('Pine') || stop.location.includes('Ridge') || stop.location.includes('Harbor') || stop.location.includes('Finish'))).toBe(true)
  })

  it('dates the sample from its own start day', () => {
    const planned = schedule(seedState().stops, '2026-07-10')
    expect(planned[0]?.arrive).toBe('2026-07-10')
    expect(planned.find((stop) => stop.id === 'sample-pine')?.leave).toBe('2026-07-11')
    expect(planned.find((stop) => stop.id === 'sample-harbor')?.arrive).toBe('2026-07-11')
    expect(statesCrossed(seedState().stops)).toEqual(['CA', 'NV'])
  })

  it('compares nights with the target and previews sketch ideas without changing the saved route', () => {
    const state = seedState()
    expect(targetCompare(3, 4, 6)).toContain('1 short')
    const preview = previewSketch(state.stops, state.ideas, state.meta.sketchIdeaIds)
    expect(nightTotal(preview)).toBe(4)
    expect(nightTotal(state.stops)).toBe(3)
    const withIdea = insertIdea(state.stops, state.ideas[0]!)
    expect(withIdea.some((stop) => stop.id === 'from-idea-berry-farm')).toBe(true)
  })

  it('builds planning notes from the stored trip, not from hardcoded places', () => {
    const state = seedState()
    const legs = new Map([
      ['sample-home>sample-pine', { fromId: 'sample-home', toId: 'sample-pine', miles: 80, hours: 1.5, source: 'road' as const }],
      ['sample-pine>sample-ridge', { fromId: 'sample-pine', toId: 'sample-ridge', miles: 400, hours: 7, source: 'road' as const }],
      ['sample-ridge>sample-harbor', { fromId: 'sample-ridge', toId: 'sample-harbor', miles: 40, hours: 1, source: 'road' as const }],
    ])
    const found = suggestions(state, legs)
    expect(found.some((item) => item.id === 'nights-target')).toBe(true)
    expect(found.some((item) => item.id.startsWith('long-') && item.title === 'Long driving day')).toBe(true)
    expect(found.some((item) => item.id.startsWith('closed-sample-ridge'))).toBe(true)
    expect(found.some((item) => item.id === 'maybe-sample-finish')).toBe(true)
  })

  it('accepts a parent import file and keeps demo source free of a real route', () => {
    const sample = parseTripImport(seedState())
    expect(sample.stops).toHaveLength(5)
    const source = readFileSync(new URL('./seed.ts', import.meta.url), 'utf8')
    expect(source).toContain('Sample lake loop')
    expect(source).toContain('2026-07-10')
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
