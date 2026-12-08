import type { StudyItem } from './catalog'

export const SESSION_SIZE = 8
export const BOSS_SIZE = 4
export const POINTS_HIT = 10
export const POINTS_BOSS = 20
export const STREAK_BONUS = 5
export const LEVEL_SPAN = 80

const HOUR = 60 * 60 * 1000

export type ItemRecord = {
  correct: number
  missed: number
  streak: number
  mastered: boolean
  lastResult: 'hit' | 'miss' | null
  lastSeen: number
  dueAt: number
}

export type SessionRecord = {
  at: number
  subjectId: string
  answered: number
  correct: number
  points: number
  durationMs: number
  boss: boolean
}

export type SubjectState = {
  points: number
  bestStreak: number
  runStreak: number
  dayStreak: number
  lastDay: string
  sessions: number
  timeMs: number
  items: Record<string, ItemRecord>
  recent: SessionRecord[]
  learned: string[]
}

export type StudyState = {
  email: string
  name: string
  updatedAt: number
  subjects: Record<string, SubjectState>
}

export function emptySubject(): SubjectState {
  return {
    points: 0,
    bestStreak: 0,
    runStreak: 0,
    dayStreak: 0,
    lastDay: '',
    sessions: 0,
    timeMs: 0,
    items: {},
    recent: [],
    learned: [],
  }
}

export function emptyStudy(email: string, name: string, now = Date.now()): StudyState {
  return { email, name, updatedAt: now, subjects: {} }
}

export function subjectState(study: StudyState, subjectId: string): SubjectState {
  const found = study.subjects[subjectId]
  if (!found) return emptySubject()
  return {
    ...emptySubject(),
    ...found,
    items: found.items ?? {},
    recent: found.recent ?? [],
    learned: found.learned ?? [],
  }
}

export function levelFor(points: number): number {
  return Math.floor(Math.max(0, points) / LEVEL_SPAN) + 1
}

export function topicFor(item: StudyItem): string {
  const kindLabel = item.type === 'multiple_choice'
    ? 'multiple choice'
    : item.type === 'short_answer'
      ? 'short answer'
      : item.type === 'fill_blank'
        ? 'fill in the blank'
        : item.type === 'ordering'
          ? 'ordering'
          : item.type === 'diagram'
            ? 'diagram'
            : 'vocabulary'
  const lesson = item.source.match(/Lesson \d+/)?.[0]
  if (lesson) return `${lesson} · ${kindLabel}`
  const page = item.source.match(/4A-\d+/)?.[0]
  if (page || item.id.startsWith('sp4a')) return `Capítulo 4A${page ? ` · ${page}` : ''} · ${kindLabel}`
  if (item.source.toLowerCase().includes('unit introduction')) return `Unit introduction · ${kindLabel}`
  if (item.source.toLowerCase().includes('study guide')) return `Study guide · ${kindLabel}`
  if (item.id.startsWith('sci-') || item.emphasis) {
    if (item.emphasis === 'star') return `Most important · ${kindLabel}`
    if (item.emphasis === 'vocab') return `Vocabulary · ${kindLabel}`
    if (item.emphasis === 'check') return `Also on the sheet · ${kindLabel}`
  }
  return `History · ${kindLabel}`
}

function hashSeed(seed: string): number {
  let hash = 2166136261
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return hash >>> 0
}

export function shuffledChoices(item: StudyItem): string[] {
  const choices = [...(item.choices ?? [])]
  if (choices.length < 2) return choices
  let hash = hashSeed(item.id)
  for (let index = choices.length - 1; index > 0; index -= 1) {
    hash = Math.imul(hash ^ (hash >>> 16), 2246822507) >>> 0
    const swap = hash % (index + 1)
    const current = choices[index]
    choices[index] = choices[swap]
    choices[swap] = current
  }
  const same = choices.every((choice, index) => choice === item.choices?.[index])
  if (same) {
    const first = choices.shift()
    if (first) choices.push(first)
  }
  return choices
}

function byNeed(state: SubjectState) {
  return (left: StudyItem, right: StudyItem) => {
    const a = state.items[left.id]
    const b = state.items[right.id]
    return (b?.missed ?? 0) - (a?.missed ?? 0) || (b?.lastSeen ?? 0) - (a?.lastSeen ?? 0)
  }
}

export function buildQueue(items: StudyItem[], state: SubjectState, now: number, size = SESSION_SIZE, rng: () => number = Math.random): StudyItem[] {
  const unseen: StudyItem[] = []
  const dueMiss: StudyItem[] = []
  const dueOther: StudyItem[] = []
  const later: StudyItem[] = []
  for (const item of items) {
    const stat = state.items[item.id]
    if (!stat || stat.correct + stat.missed === 0) unseen.push(item)
    else if (stat.dueAt <= now && stat.lastResult === 'miss') dueMiss.push(item)
    else if (stat.dueAt <= now && !stat.mastered) dueOther.push(item)
    else later.push(item)
  }
  dueMiss.sort(byNeed(state))
  dueOther.sort(byNeed(state))
  const mix = (group: StudyItem[]) => [...group].sort(() => rng() - 0.5)
  const starsFirst = (group: StudyItem[], shuffle: boolean) => {
    const stars = group.filter((item) => item.emphasis === 'star')
    const rest = group.filter((item) => item.emphasis !== 'star')
    if (stars.length === 0) return shuffle ? mix(group) : group
    return [...(shuffle ? mix(stars) : stars), ...(shuffle ? mix(rest) : rest)]
  }
  return [...starsFirst(dueMiss, false), ...starsFirst(unseen, true), ...starsFirst(dueOther, false), ...starsFirst(later, false)].slice(0, Math.min(size, items.length))
}

export function buildBoss(items: StudyItem[], state: SubjectState, size = BOSS_SIZE): StudyItem[] {
  return items
    .filter((item) => {
      const stat = state.items[item.id]
      return Boolean(stat && stat.missed > 0 && !stat.mastered)
    })
    .sort(byNeed(state))
    .slice(0, size)
}

function intervalFor(hit: boolean, streak: number): number {
  if (!hit) return 0
  if (streak >= 3) return 5 * 24 * HOUR
  if (streak >= 2) return 2 * 24 * HOUR
  return 12 * HOUR
}

export function applyAnswer(
  study: StudyState,
  subjectId: string,
  item: StudyItem,
  hit: boolean,
  now: number,
  boss = false,
  options?: { award?: number; masterOnHit?: boolean },
): { study: StudyState; gained: number } {
  const current = subjectState(study, subjectId)
  const prev = current.items[item.id] ?? {
    correct: 0,
    missed: 0,
    streak: 0,
    mastered: false,
    lastResult: null,
    lastSeen: 0,
    dueAt: 0,
  }
  const streak = hit ? prev.streak + 1 : 0
  const runStreak = hit ? current.runStreak + 1 : 0
  let gained = 0
  if (options?.award != null) gained = options.award
  else if (hit) {
    gained = boss ? POINTS_BOSS : POINTS_HIT
    if (!boss && runStreak > 0 && runStreak % 3 === 0) gained += STREAK_BONUS
  }
  const next: SubjectState = {
    ...current,
    points: current.points + gained,
    bestStreak: Math.max(current.bestStreak, runStreak),
    runStreak,
    items: {
      ...current.items,
      [item.id]: {
        correct: prev.correct + (hit ? 1 : 0),
        missed: prev.missed + (hit ? 0 : 1),
        streak,
        mastered: hit && (options?.masterOnHit === true || streak >= 2),
        lastResult: hit ? 'hit' : 'miss',
        lastSeen: now,
        dueAt: now + intervalFor(hit, streak),
      },
    },
  }
  return {
    gained,
    study: { ...study, updatedAt: now, subjects: { ...study.subjects, [subjectId]: next } },
  }
}

function dayKey(now: number): string {
  const date = new Date(now)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function previousDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number)
  const stamp = Date.UTC(year, month - 1, date) - 24 * HOUR
  return new Date(stamp).toISOString().slice(0, 10)
}

export function closeSession(
  study: StudyState,
  summary: {
    subjectId: string
    answered: number
    correct: number
    points: number
    durationMs: number
    boss: boolean
    now: number
  },
): StudyState {
  const current = subjectState(study, summary.subjectId)
  const day = dayKey(summary.now)
  const dayStreak = current.lastDay === day
    ? current.dayStreak
    : current.lastDay === previousDay(day)
      ? current.dayStreak + 1
      : 1
  const recent: SessionRecord = {
    at: summary.now,
    subjectId: summary.subjectId,
    answered: summary.answered,
    correct: summary.correct,
    points: summary.points,
    durationMs: summary.durationMs,
    boss: summary.boss,
  }
  const next: SubjectState = {
    ...current,
    sessions: current.sessions + 1,
    timeMs: current.timeMs + Math.max(0, summary.durationMs),
    dayStreak: dayStreak || 1,
    lastDay: day,
    recent: [recent, ...current.recent].slice(0, 12),
  }
  return { ...study, updatedAt: summary.now, subjects: { ...study.subjects, [summary.subjectId]: next } }
}

export type TopicStat = { topic: string; accuracy: number; attempts: number }

export function subjectReport(items: StudyItem[], state: SubjectState): {
  mastered: number
  missed: number
  seen: number
  total: number
  weakest: TopicStat[]
} {
  const topics = new Map<string, { correct: number; attempts: number }>()
  let mastered = 0
  let missed = 0
  let seen = 0
  for (const item of items) {
    const stat = state.items[item.id]
    const attempts = stat ? stat.correct + stat.missed : 0
    if (!stat || attempts === 0) continue
    seen += 1
    if (stat.mastered) mastered += 1
    else if (stat.missed > 0) missed += 1
    const topic = topicFor(item)
    const row = topics.get(topic) ?? { correct: 0, attempts: 0 }
    row.correct += stat.correct
    row.attempts += attempts
    topics.set(topic, row)
  }
  const weakest = [...topics.entries()]
    .map(([topic, row]) => ({ topic, accuracy: row.attempts ? row.correct / row.attempts : 0, attempts: row.attempts }))
    .sort((left, right) => left.accuracy - right.accuracy || right.attempts - left.attempts)
    .slice(0, 4)
  return { mastered, missed, seen, total: items.length, weakest }
}

export function reviewCount(items: StudyItem[], state: SubjectState, now: number): number {
  return items.filter((item) => {
    const stat = state.items[item.id]
    return Boolean(stat && stat.correct + stat.missed > 0 && !stat.mastered && stat.dueAt <= now)
  }).length
}

export function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60000)
  if (minutes < 1) return 'under a minute'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours} h ${rest} min` : `${hours} h`
}

export function formatDue(iso: string): string {
  if (!iso) return ''
  const [year, month, date] = iso.split('-').map(Number)
  if (!year || !month || !date) return iso
  return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export function formatWhen(stamp: number): string {
  return new Date(stamp).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}
