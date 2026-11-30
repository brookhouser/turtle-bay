import { describe, expect, it } from 'vitest'
import { subjectById, type StudyItem } from './catalog'
import { applyAnswer, emptyStudy, subjectState } from './engine'
import { normalizeAnswer } from './grade'
import { markTopicRead, reviewMisses, topicChecks, topicsFor, topicStanding, TOPICS } from './learn'

function everyItem(): StudyItem[] {
  return ['history_ch15_16', 'spanish_4a'].flatMap((id) => {
    const pack = subjectById(id)!
    return [...pack.items, ...pack.written, ...pack.extras]
  })
}

describe('learn topics', () => {
  it('gives every question an explanation and a hint that does not say the answer', () => {
    const items = everyItem()
    expect(items.length).toBe(167)
    for (const item of items) {
      expect(item.explain && item.explain.length > 0).toBe(true)
      expect(item.hint && item.hint.length > 0).toBe(true)
      const answer = normalizeAnswer(item.answer)
      if (answer.length > 12) expect(normalizeAnswer(item.hint ?? '')).not.toContain(answer)
    }
  })

  it('checks three to five real questions on each topic', () => {
    expect(topicsFor('history_ch15_16').map((topic) => topic.title)).toEqual([
      'Lesson 15 words',
      'Dynasties and the Mandate of Heaven',
      'From the Han’s fall to the Tang',
      'Aristocracy, then meritocracy',
      'Exams under the Ming',
      'Lesson 16: three changes',
      'Rice and the shift south',
      'Trade from Tang to Song',
      'Cities and foot binding',
      'The study-guide answers',
    ])
    expect(topicsFor('spanish_4a')).toHaveLength(7)
    for (const topic of TOPICS) {
      expect(topic.points.length).toBeGreaterThanOrEqual(3)
      expect(topic.points.length).toBeLessThanOrEqual(6)
      const pack = subjectById(topic.subjectId)!
      const checks = topicChecks(topic, pack)
      expect(checks).toHaveLength(topic.checkIds.length)
      expect(checks.length).toBeGreaterThanOrEqual(3)
      expect(checks.length).toBeLessThanOrEqual(5)
      expect(checks.every((item) => item.on_test)).toBe(true)
    }
  })

  it('moves a topic from learned to practicing to mastered, and holds a miss for review', () => {
    const topic = topicsFor('history_ch15_16')[0]
    const pack = subjectById('history_ch15_16')!
    let study = emptyStudy('sambrookhouser@gmail.com', 'Sam', 1_000)
    expect(topicStanding(topic, study)).toBe('new')
    study = markTopicRead(study, topic.subjectId, topic.id, 1_000)
    expect(topicStanding(topic, study)).toBe('learned')
    const item = topicChecks(topic, pack)[0]
    study = applyAnswer(study, topic.subjectId, item, false, 2_000).study
    expect(topicStanding(topic, study)).toBe('practicing')
    expect(reviewMisses(pack.items, study, pack.id).map((row) => row.id)).toContain(item.id)
    study = applyAnswer(study, topic.subjectId, item, true, 3_000).study
    expect(subjectState(study, topic.subjectId).items[item.id].mastered).toBe(false)
    study = applyAnswer(study, topic.subjectId, item, true, 4_000).study
    expect(subjectState(study, topic.subjectId).items[item.id].mastered).toBe(true)
    expect(reviewMisses(pack.items, study, pack.id).map((row) => row.id)).not.toContain(item.id)
  })
})
