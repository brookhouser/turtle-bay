import { describe, expect, it } from 'vitest'
import { isPending, keyPoints, subjectById } from './catalog'
import {
  applyAnswer,
  buildBoss,
  buildQueue,
  closeSession,
  emptyStudy,
  levelFor,
  reviewCount,
  shuffledChoices,
  subjectReport,
  subjectState,
} from './engine'
import { gradeItem } from './grade'

const history = subjectById('history_ch15_16')
const spanish = subjectById('spanish_4a')

describe('study catalog', () => {
  it('splits history into the test, the written questions, and off-list extras', () => {
    expect(history).toBeTruthy()
    expect(spanish).toBeTruthy()
    expect(history!.items.length + history!.written.length + history!.extras.length).toBe(76)
    expect(history!.items.filter((item) => item.on_test)).toHaveLength(62)
    expect(history!.written.map((item) => item.id)).toEqual(['h-sg-q1', 'h-sg-q2', 'h-sg-q3', 'h-sg-q4', 'h-sg-q5', 'h-sg-q6'])
    expect(history!.extras.map((item) => item.id).sort()).toEqual([
      'h15-enr-exam-hours',
      'h15-fb-yuan-fall',
      'h15-mc-gobi',
      'h15-mc-kublai',
      'h15-mc-yuan-known',
      'h15-ord-mongol-classes',
      'h15-sa-kublai-exams',
      'h16-enr-rivers',
    ])
    expect(history!.items.some((item) => item.id.startsWith('h-sg-q') || !item.on_test)).toBe(false)
    expect(spanish!.items).toHaveLength(91)
    expect(spanish!.written).toEqual([])
    expect(spanish!.extras).toEqual([])
    const poem = history!.written.find((item) => item.id === 'h-sg-q3')!
    expect(isPending(poem)).toBe(true)
    expect(keyPoints(poem)).toEqual([])
    expect(keyPoints(history!.written[0]).length).toBeGreaterThan(1)
    for (const item of [...history!.items, ...history!.written, ...history!.extras, ...spanish!.items]) {
      expect(item.prompt.length).toBeGreaterThan(0)
      expect(item.answer.length).toBeGreaterThan(0)
      if (item.type === 'multiple_choice' || item.type === 'ordering') {
        expect(item.choices?.length).toBeGreaterThan(1)
      }
    }
  })
})

describe('grading', () => {
  it('accepts a vocabulary alternate and a fill-in year', () => {
    const vocab = history!.items.find((item) => item.id === 'h15-v-aristocracy')!
    const year = history!.items.find((item) => item.id === 'h15-fb-qin-year')!
    expect(gradeItem(vocab, 'ruling class of noble families')).toBe(true)
    expect(gradeItem(vocab, 'a kind of rice')).toBe(false)
    expect(gradeItem(year, '221')).toBe(true)
    expect(gradeItem(year, '206')).toBe(false)
    const ir = spanish!.items.find((item) => item.id === 'sp4a-fb-ir-voy')!
    expect(gradeItem(ir, 'voy')).toBe(true)
  })

  it('grades dynasty order from the choice sequence', () => {
    const order = history!.items.find((item) => item.id === 'h15-ord-dynasties')!
    expect(gradeItem(order, ['Qin', 'Han', 'Sui', 'Tang', 'Song', 'Yuan', 'Ming'])).toBe(true)
    expect(gradeItem(order, ['Ming', 'Yuan', 'Song', 'Tang', 'Sui', 'Han', 'Qin'])).toBe(false)
    expect(shuffledChoices(order)).not.toEqual(order.choices)
  })

  it('accepts a short answer that covers the textbook wording', () => {
    const item = history!.items.find((entry) => entry.id === 'h15-sa-essential')!
    expect(gradeItem(item, 'The Song used civil service exams so officials were chosen for merit instead of birth.')).toBe(true)
    expect(gradeItem(item, 'Qin Shi Huangdi burned the books.')).toBe(false)
  })
})

describe('session engine', () => {
  it('brings missed items back before new ones', () => {
    const items = history!.items.slice(0, 6)
    let study = emptyStudy('sambrookhouser@gmail.com', 'Sam', 1_000)
    study = applyAnswer(study, 'history_ch15_16', items[2], false, 1_000).study
    const queue = buildQueue(items, subjectState(study, 'history_ch15_16'), 2_000, 3, () => 0)
    expect(queue[0].id).toBe(items[2].id)
    expect(queue).toHaveLength(3)
  })

  it('masters an item after two hits and schedules a miss immediately', () => {
    const item = history!.items[0]
    let study = emptyStudy('sambrookhouser@gmail.com', 'Sam', 1_000)
    study = applyAnswer(study, 'history_ch15_16', item, true, 1_000).study
    expect(subjectState(study, 'history_ch15_16').items[item.id].mastered).toBe(false)
    study = applyAnswer(study, 'history_ch15_16', item, true, 2_000).study
    const mastered = subjectState(study, 'history_ch15_16').items[item.id]
    expect(mastered.mastered).toBe(true)
    expect(mastered.dueAt).toBeGreaterThan(2_000)
    study = applyAnswer(study, 'history_ch15_16', item, false, 3_000).study
    const missed = subjectState(study, 'history_ch15_16').items[item.id]
    expect(missed.mastered).toBe(false)
    expect(missed.dueAt).toBe(3_000)
    expect(reviewCount(history!.items, subjectState(study, 'history_ch15_16'), 3_000)).toBe(1)
  })

  it('pays a boss hit double and opens a boss from misses', () => {
    const items = history!.items.slice(0, 4)
    let study = emptyStudy('sambrookhouser@gmail.com', 'Sam', 1_000)
    study = applyAnswer(study, 'history_ch15_16', items[0], false, 1_000).study
    study = applyAnswer(study, 'history_ch15_16', items[1], false, 1_100).study
    expect(buildBoss(items, subjectState(study, 'history_ch15_16')).map((item) => item.id)).toEqual([items[1].id, items[0].id])
    const paid = applyAnswer(study, 'history_ch15_16', items[0], true, 1_200, true)
    expect(paid.gained).toBe(20)
    expect(levelFor(0)).toBe(1)
    expect(levelFor(80)).toBe(2)
  })

  it('counts a day streak across consecutive days and reports the weak topic', () => {
    const item = history!.items.find((entry) => entry.id === 'h15-v-dynasty')!
    let study = emptyStudy('sambrookhouser@gmail.com', 'Sam', Date.parse('2026-12-01T18:00:00Z'))
    study = applyAnswer(study, 'history_ch15_16', item, false, Date.parse('2026-12-01T18:00:00Z')).study
    study = closeSession(study, {
      subjectId: 'history_ch15_16',
      answered: 1,
      correct: 0,
      points: 0,
      durationMs: 60_000,
      boss: false,
      now: Date.parse('2026-12-01T18:05:00Z'),
    })
    study = closeSession(study, {
      subjectId: 'history_ch15_16',
      answered: 1,
      correct: 1,
      points: 10,
      durationMs: 60_000,
      boss: false,
      now: Date.parse('2026-12-02T18:05:00Z'),
    })
    const state = subjectState(study, 'history_ch15_16')
    expect(state.dayStreak).toBe(2)
    expect(state.sessions).toBe(2)
    expect(state.timeMs).toBe(120_000)
    const report = subjectReport(history!.items, state)
    expect(report.missed).toBe(1)
    expect(report.weakest[0]?.topic).toContain('Lesson 15')
  })
})
