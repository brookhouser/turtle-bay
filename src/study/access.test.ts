import { describe, expect, it } from 'vitest'
import { maySaveStudy } from './access'

describe('study saves', () => {
  it('lets Sam and a parent save only their own progress', () => {
    expect(maySaveStudy('sambrookhouser@gmail.com', 'sambrookhouser@gmail.com')).toBe(true)
    expect(maySaveStudy('brookhouser@gmail.com', 'brookhouser@gmail.com')).toBe(true)
    expect(maySaveStudy('bbrookhouser@gmail.com', 'bbrookhouser@gmail.com')).toBe(true)
    expect(maySaveStudy('sambrookhouser@gmail.com', 'brookhouser@gmail.com')).toBe(false)
    expect(maySaveStudy('brookhouser@gmail.com', 'sambrookhouser@gmail.com')).toBe(false)
    expect(maySaveStudy('wilsonbrookhouser@gmail.com', 'wilsonbrookhouser@gmail.com')).toBe(false)
    expect(maySaveStudy('sambrookhouser@gmail.com', null)).toBe(false)
  })
})
