/**
 * conflictDetector.js
 *
 * Detects scheduling conflicts for a candidate appointment against a list of
 * existing appointments, and suggests up to 3 free time slots on the same day.
 *
 * Rules:
 *  - Both timed  → flag if time ranges intersect (half-open: [start, end) )
 *  - One all-day → flag entire day as conflicting
 *  - Both all-day → flag as conflict
 *  - Placeholders count as conflicts (they hold the slot intentionally)
 *  - Multi-day appointments: date ranges must overlap AND times must conflict
 */

/* ─────────────────────────────────────────
   Internal time helpers
───────────────────────────────────────── */

/** "HH:MM" → minutes since midnight */
function toMins(hhmm) {
  if (!hhmm) return null
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** minutes since midnight → "HH:MM" */
function fromMins(mins) {
  const h = Math.floor(mins / 60) % 24
  const m = mins % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Label for a slot start-time in minutes */
function slotLabel(startMins) {
  if (startMins < 12 * 60) return 'Morning'
  if (startMins < 17 * 60) return 'Afternoon'
  return 'Evening'
}

/* ─────────────────────────────────────────
   Date-range overlap
───────────────────────────────────────── */

/**
 * Returns true when two date ranges overlap (inclusive on both ends).
 * Dates are YYYY-MM-DD strings — lexicographic comparison is safe.
 */
function dateRangesOverlap(a, b) {
  return a.startDate <= b.endDate && b.startDate <= a.endDate
}

/* ─────────────────────────────────────────
   Time-range overlap
───────────────────────────────────────── */

/**
 * Returns true when two appointments' times conflict.
 *
 * Overlap matrix:
 *                      | b timed | b all-day |
 *   a timed            |  check  |  yes      |
 *   a all-day          |  yes    |  yes      |
 */
function timesConflict(a, b) {
  const aAllDay = !a.startTime || !a.endTime
  const bAllDay = !b.startTime || !b.endTime

  if (aAllDay || bAllDay) return true  // all-day always conflicts if dates overlap

  const aStart = toMins(a.startTime)
  const aEnd   = toMins(a.endTime)
  const bStart = toMins(b.startTime)
  const bEnd   = toMins(b.endTime)

  // Half-open interval overlap: [aStart, aEnd) ∩ [bStart, bEnd)
  return aStart < bEnd && bStart < aEnd
}

/* ─────────────────────────────────────────
   Suggested slots
───────────────────────────────────────── */

/**
 * Given existing appointments on a day, return up to 3 free 1-hour windows
 * spread across morning / afternoon / evening.
 *
 * @param {object[]} existingOnDay  - appointments that touch the target date
 * @param {number}   durationMins   - desired slot length (default 60)
 * @returns {{ startTime: string, endTime: string, label: string }[]}
 */
function suggestSlots(existingOnDay, durationMins = 60) {
  // Build list of busy minute-ranges from timed appointments
  const busyRanges = existingOnDay
    .filter((a) => a.startTime && a.endTime)
    .map((a) => ({ start: toMins(a.startTime), end: toMins(a.endTime) }))

  // All-day appointments block the whole workday
  const hasAllDay = existingOnDay.some((a) => !a.startTime || !a.endTime)
  if (hasAllDay) {
    busyRanges.push({ start: 0, end: 24 * 60 })
  }

  function isFree(startM) {
    const endM = startM + durationMins
    return !busyRanges.some((b) => startM < b.end && b.start < endM)
  }

  // Candidate start times: every 30 min, 07:00 → 20:30 (last slot ends 21:30)
  const candidates = []
  for (let m = 7 * 60; m <= 20 * 60 + 30; m += 30) {
    if (isFree(m)) candidates.push(m)
  }

  // Pick one representative from each period of the day, prefer round hours
  const periods = [
    { min: 7 * 60,  max: 12 * 60, preferred: [9 * 60, 8 * 60, 10 * 60, 11 * 60] },
    { min: 12 * 60, max: 17 * 60, preferred: [13 * 60, 14 * 60, 12 * 60, 15 * 60, 16 * 60] },
    { min: 17 * 60, max: 21 * 60 + 30, preferred: [18 * 60, 17 * 60, 19 * 60, 20 * 60] },
  ]

  const picks = []
  for (const period of periods) {
    const inPeriod = candidates.filter((m) => m >= period.min && m < period.max)
    if (!inPeriod.length) continue
    // Prefer the pre-set "nice" times; otherwise take the first free one
    const best = period.preferred.find((p) => inPeriod.includes(p)) ?? inPeriod[0]
    picks.push(best)
    if (picks.length === 3) break
  }

  // If fewer than 3 picked, fill from remaining candidates
  if (picks.length < 3) {
    for (const m of candidates) {
      if (!picks.includes(m)) {
        picks.push(m)
        if (picks.length === 3) break
      }
    }
  }

  return picks.slice(0, 3).map((startM) => ({
    startTime: fromMins(startM),
    endTime:   fromMins(startM + durationMins),
    label:     slotLabel(startM),
  }))
}

/* ─────────────────────────────────────────
   Public API
───────────────────────────────────────── */

/**
 * Checks whether `candidate` conflicts with any appointment in `existing`.
 *
 * @param {object}   candidate  - the appointment being created / edited
 * @param {object[]} existing   - all stored appointments
 * @param {string}   [skipId]   - id to ignore (for edit mode — skip self)
 *
 * @returns {{
 *   hasConflict: boolean,
 *   conflictingWith: object[],
 *   suggestedSlots: { startTime: string, endTime: string, label: string }[]
 * }}
 */
export function detectConflicts(candidate, existing, skipId = null) {
  const pool = skipId ? existing.filter((a) => a.id !== skipId) : existing

  const conflictingWith = pool.filter(
    (a) => dateRangesOverlap(candidate, a) && timesConflict(candidate, a)
  )

  // Gather all appointments that touch the candidate's *start* date for slot suggestions
  const onStartDay = pool.filter(
    (a) =>
      a.startDate <= candidate.startDate && candidate.startDate <= a.endDate
  )

  // Infer duration from the candidate (default 60 min if only start time provided)
  let durationMins = 60
  if (candidate.startTime && candidate.endTime) {
    const d = toMins(candidate.endTime) - toMins(candidate.startTime)
    if (d > 0) durationMins = d
  }

  const suggestedSlots =
    conflictingWith.length > 0 ? suggestSlots(onStartDay, durationMins) : []

  return {
    hasConflict:    conflictingWith.length > 0,
    conflictingWith,
    suggestedSlots,
  }
}

/** Convenience: format "HH:MM" → "9:00 am" style for display */
export function fmt12(hhmm) {
  if (!hhmm) return 'All day'
  const [h, m] = hhmm.split(':').map(Number)
  const ampm = h >= 12 ? 'pm' : 'am'
  const h12  = h % 12 || 12
  return m === 0 ? `${h12} ${ampm}` : `${h12}:${String(m).padStart(2, '0')} ${ampm}`
}
