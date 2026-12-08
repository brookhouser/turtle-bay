import type { StudyItem } from './catalog'

const STOP = new Set([
  'a', 'an', 'the', 'of', 'to', 'and', 'or', 'in', 'on', 'for', 'as', 'was', 'were', 'is', 'are',
  'it', 'that', 'by', 'with', 'from', 'his', 'he', 'who', 'this', 'their', 'them', 'into', 'than',
  'then', 'its', 'be', 'been', 'had', 'have', 'has', 'but', 'not', 'they', 'could', 'would',
  'under', 'which', 'what', 'how', 'when', 'while', 'there', 'also', 'into', 'over', 'only',
])

export function normalizeAnswer(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function accepted(item: StudyItem): string[] {
  return [item.answer, ...(item.accepted_alternates ?? [])].map(normalizeAnswer).filter(Boolean)
}

export function contentTokens(value: string): string[] {
  return normalizeAnswer(value).split(' ').filter((word) => word.length > 2 && !STOP.has(word))
}

function phraseHit(given: string, option: string): boolean {
  if (!option) return false
  if (given === option) return true
  return option.length >= 2 && ` ${given} `.includes(` ${option} `)
}

function overlapHit(given: string, option: string): boolean {
  const wanted = contentTokens(option)
  const have = new Set(contentTokens(given))
  if (wanted.length < 3 || have.size < 3) return false
  const hit = wanted.filter((word) => have.has(word)).length
  return hit / wanted.length >= 0.55
}

export function gradeItem(item: StudyItem, input: string | string[]): boolean {
  const given = (Array.isArray(input) ? input : [input]).map(normalizeAnswer).filter(Boolean).join(' ')
  if (!given) return false
  const options = accepted(item)
  if (item.type === 'ordering' || item.type === 'multiple_choice' || item.type === 'diagram') return options.includes(given)
  if (options.some((option) => phraseHit(given, option))) return true
  if (item.type === 'short_answer' || item.type === 'vocab') return options.some((option) => overlapHit(given, option))
  return false
}
