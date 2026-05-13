import { format, isToday, isTomorrow, isPast } from 'date-fns'

/** Returns a friendly label like "Today", "Tomorrow", or "Mon, May 12" */
export function friendlyDate(date) {
  if (isToday(date)) return 'Today'
  if (isTomorrow(date)) return 'Tomorrow'
  return format(date, 'EEE, MMM d')
}

/** Returns true if a date is overdue (in the past and not today) */
export function isOverdue(date) {
  return isPast(date) && !isToday(date)
}

/**
 * Formats a Date as a YYYY-MM-DD string using the device's LOCAL timezone.
 * Never use toISOString() for this — it converts to UTC first, which shifts
 * the date backwards for timezones ahead of UTC (e.g. Singapore UTC+8).
 */
export function toLocalDateString(date) {
  return format(date, 'yyyy-MM-dd')
}
