import { format } from 'date-fns'
import type { PlanDTO } from './hooks'

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** A calendar date from the API ("2026-12-25") shown without any time zone shift. */
export function day(d: string): Date {
  return new Date(`${d}T12:00:00`)
}

export function shortDate(d: string): string {
  return format(day(d), 'd MMM yyyy')
}

function ordinal(n: number): string {
  const v = n % 100
  if (v >= 11 && v <= 13) return `${n}th`
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`
}

/** "Every month on the 25th", "Every Wednesday", "Every year on 15 Mar". */
export function scheduleLabel(p: Pick<PlanDTO, 'frequency' | 'dayOfMonth' | 'startDate'>): string {
  const start = day(p.startDate ?? '1970-01-01')
  switch (p.frequency) {
    case 'WEEKLY':
      return `Every ${WEEKDAYS[start.getDay()]}`
    case 'YEARLY':
      return `Every year on ${format(start, 'd MMM')}`
    default:
      return p.dayOfMonth === 31
        ? 'Every month on the last day'
        : `Every month on the ${ordinal(p.dayOfMonth ?? start.getDate())}`
  }
}
