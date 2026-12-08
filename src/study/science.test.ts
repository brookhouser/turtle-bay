import { describe, expect, it } from 'vitest'
import { subjectById } from './catalog'
import { buildQueue, emptyStudy, formatDue, subjectState } from './engine'
import { gradeItem } from './grade'
import { topicsFor } from './learn'

describe('science biological processes', () => {
  const science = subjectById('science_bio')

  it('shows Thursday, December 10 and keeps starred items ahead of the rest', () => {
    expect(science).toBeTruthy()
    expect(formatDue(science!.due)).toBe('Thursday, December 10')
    expect(science!.items.filter((item) => item.type === 'vocab')).toHaveLength(44)
    expect(science!.items.filter((item) => item.emphasis === 'star')).toHaveLength(17)
    expect(science!.items.filter((item) => item.emphasis === 'check')).toHaveLength(15)
    expect(science!.items.filter((item) => item.type === 'diagram')).toHaveLength(3)
    expect(science!.written).toHaveLength(6)
    expect(science!.extras).toHaveLength(0)
    const queue = buildQueue(science!.items, subjectState(emptyStudy('sambrookhouser@gmail.com', 'Sam', 1), 'science_bio'), 1, 8, () => 0.2)
    expect(queue.every((item) => item.emphasis === 'star')).toBe(true)
  })

  it('puts Most important topics first and grades a labeled diagram', () => {
    const topics = topicsFor('science_bio')
    expect(topics.slice(0, 5).every((topic) => topic.badge === 'Most important')).toBe(true)
    expect(topics.slice(5).every((topic) => !topic.badge)).toBe(true)
    const plant = science!.items.find((item) => item.id === 'sci-d-plant')!
    expect(gradeItem(plant, plant.slots!.map((slot) => slot.answer))).toBe(true)
    expect(gradeItem(plant, [...plant.slots!.map((slot) => slot.answer)].reverse())).toBe(false)
    const photo = science!.items.find((item) => item.id === 'sci-s-eq-photo')!
    expect(gradeItem(photo, 'glucose')).toBe(true)
    expect(gradeItem(photo, 'ATP')).toBe(false)
  })
})
