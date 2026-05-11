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
