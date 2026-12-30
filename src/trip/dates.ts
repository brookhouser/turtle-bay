const DAY_MS = 86_400_000

export function parseDay(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`)
}

export function toIso(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function addDays(iso: string, days: number): string {
  return toIso(new Date(parseDay(iso).getTime() + days * DAY_MS))
}

export function weekdayIndex(iso: string): number {
  return parseDay(iso).getUTCDay()
}

export function formatDay(iso: string): string {
  return parseDay(iso).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export function daysUntil(iso: string, today = new Date()): number {
  const start = parseDay(iso).getTime()
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate(), 12)
  return Math.round((start - now) / DAY_MS)
}
