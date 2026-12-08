import content from '../data/study-content.json'
import science from '../data/science-bio.json'

export type ItemType = 'vocab' | 'short_answer' | 'multiple_choice' | 'fill_blank' | 'ordering' | 'diagram'

export type DiagramSlot = { answer: string; x: number; y: number }

export type StudyItem = {
  id: string
  type: ItemType
  prompt: string
  answer: string
  accepted_alternates: string[]
  explanation: string
  source: string
  choices?: string[]
  on_test: boolean
  explain?: string
  hint?: string
  emphasis?: 'star' | 'check' | 'vocab'
  diagram?: 'plant' | 'animal' | 'cycle'
  slots?: DiagramSlot[]
}

type RawItem = Omit<StudyItem, 'on_test'> & { on_test?: boolean; explain?: string; hint?: string }
type RawPack = { items?: RawItem[]; note?: string }

export type SubjectPack = {
  id: string
  title: string
  due: string
  note: string
  items: StudyItem[]
  written: StudyItem[]
  extras: StudyItem[]
}

function tagged(raw: RawItem): StudyItem {
  return { ...raw, on_test: raw.on_test !== false, accepted_alternates: raw.accepted_alternates ?? [] }
}

function isWritten(item: StudyItem): boolean {
  return /^h-sg-q\d+$/.test(item.id) || item.id.startsWith('sci-w-')
}

function pack(id: string, title: string, due: string, raw: RawPack | undefined): SubjectPack {
  const items = (raw?.items ?? []).map(tagged)
  return {
    id,
    title,
    due,
    note: raw?.note ?? '',
    items: items.filter((item) => item.on_test && !isWritten(item)),
    written: items.filter(isWritten),
    extras: items.filter((item) => !item.on_test),
  }
}

const file = content as {
  history_ch15_16?: RawPack
  spanish_4a?: RawPack
}

const scienceFile = science as RawPack

export const SUBJECTS: SubjectPack[] = [
  pack('history_ch15_16', 'History · Imperial China', '2026-12-04', file.history_ch15_16),
  pack('spanish_4a', 'Spanish · Capítulo 4A', '', file.spanish_4a),
  pack('science_bio', 'Science · Biological processes', '2026-12-10', scienceFile),
]

export function subjectById(id: string): SubjectPack | undefined {
  return SUBJECTS.find((subject) => subject.id === id)
}

export function isPending(item: StudyItem): boolean {
  return item.answer.trim().toLowerCase().startsWith('not yet answered')
}

export function keyPoints(item: StudyItem): string[] {
  if (isPending(item)) return []
  const parts = item.answer
    .split(/(?<=[.!?])\s+(?=[A-Z"“])/)
    .map((part) => part.trim())
    .filter(Boolean)
  return parts.length > 0 ? parts : [item.answer.trim()]
}
