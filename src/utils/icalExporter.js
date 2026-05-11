/**
 * icalExporter.js
 *
 * Converts Flow appointments (from Zustand store) into a valid RFC 5545
 * iCalendar (.ics) string that can be downloaded and imported into
 * Apple Calendar, Google Calendar, Outlook, etc.
 *
 * On iPhone: opening the downloaded .ics file automatically prompts
 * the Calendar app to import all events.
 */

/* ─────────────────────────────────────────
   iCal text helpers
───────────────────────────────────────── */

/**
 * Escape special characters per RFC 5545 §3.3.11.
 * Affects: SUMMARY, DESCRIPTION, LOCATION, etc.
 */
function escapeText(str) {
  if (!str) return ''
  return str
    .replace(/\\/g, '\\\\')
    .replace(/;/g,  '\\;')
    .replace(/,/g,  '\\,')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '')
}

/**
 * Fold long lines at 75 octets (RFC 5545 §3.1).
 * Continuation lines begin with a single space.
 */
function foldLine(line) {
  if (line.length <= 75) return line
  const parts = [line.slice(0, 75)]
  let i = 75
  while (i < line.length) {
    parts.push('\r\n ' + line.slice(i, i + 74))
    i += 74
  }
  return parts.join('')
}

/** YYYY-MM-DD string → YYYYMMDD */
function toDateStamp(dateStr) {
  return dateStr.replace(/-/g, '')
}

/** YYYY-MM-DD + HH:MM → YYYYMMDDTHHmmss (local, no Z — lets Apple use device TZ) */
function toDateTimeStamp(dateStr, timeStr) {
  return `${dateStr.replace(/-/g, '')}T${timeStr.replace(':', '')}00`
}

/**
 * Add one calendar day to a YYYY-MM-DD string.
 * iCal uses exclusive DTEND for all-day events, so we always add 1 day.
 */
function nextDay(dateStr) {
  const d = new Date(dateStr + 'T00:00:00')
  d.setDate(d.getDate() + 1)
  return d.toISOString().slice(0, 10)
}

/** Current UTC timestamp in iCal format: YYYYMMDDTHHmmssZ */
function nowStamp() {
  return new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
    .slice(0, 15) + 'Z'
}

/* ─────────────────────────────────────────
   Single VEVENT builder
───────────────────────────────────────── */

function buildVEvent(appt) {
  const isAllDay = !appt.startTime || !appt.endTime

  /* DTSTART / DTEND */
  let dtStart, dtEnd

  if (isAllDay) {
    dtStart = `DTSTART;VALUE=DATE:${toDateStamp(appt.startDate)}`
    // Exclusive end: last day + 1
    dtEnd   = `DTEND;VALUE=DATE:${toDateStamp(nextDay(appt.endDate))}`
  } else {
    dtStart = `DTSTART:${toDateTimeStamp(appt.startDate, appt.startTime)}`
    // If multi-day timed, use endDate + endTime; otherwise same day + endTime
    const endDate = appt.endDate || appt.startDate
    dtEnd   = `DTEND:${toDateTimeStamp(endDate, appt.endTime)}`
  }

  /* Category label */
  const categoryMap = { work: 'Work', personal: 'Personal', placeholder: 'Placeholder' }
  const catLabel    = categoryMap[appt.category] ?? 'Other'

  /* STATUS — tentative for placeholders */
  const status = appt.isPlaceholder ? 'STATUS:TENTATIVE' : 'STATUS:CONFIRMED'

  /* Description = notes + category hint */
  const descParts = []
  if (appt.notes) descParts.push(appt.notes)
  descParts.push(`Category: ${catLabel}`)
  if (appt.isPlaceholder) descParts.push('(Placeholder / tentative slot)')
  const description = descParts.join('\\n')

  const lines = [
    'BEGIN:VEVENT',
    foldLine(`UID:${appt.id}@flow-app`),
    `DTSTAMP:${nowStamp()}`,
    `CREATED:${new Date(appt.createdAt ?? Date.now()).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '').slice(0, 15)}Z`,
    dtStart,
    dtEnd,
    foldLine(`SUMMARY:${escapeText(appt.title)}`),
    foldLine(`DESCRIPTION:${escapeText(description)}`),
    `CATEGORIES:${catLabel}`,
    status,
    'END:VEVENT',
  ]

  return lines.join('\r\n')
}

/* ─────────────────────────────────────────
   Public API
───────────────────────────────────────── */

/**
 * Converts an array of appointments to a full iCal string.
 *
 * @param {object[]} appointments  — from appointmentStore
 * @param {string}   calName       — calendar display name (owner's name)
 * @returns {string}               — iCal file content (use with text/calendar MIME type)
 */
export function appointmentsToIcal(appointments, calName = 'Flow') {
  const vEvents = appointments.map(buildVEvent).join('\r\n')

  const header = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//Flow Daily Navigator//NONSGML v1.0//EN`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    foldLine(`X-WR-CALNAME:${escapeText(calName)}'s Flow`),
    'X-WR-TIMEZONE:UTC',
    'X-APPLE-CALENDAR-COLOR:#185FA5',
  ].join('\r\n')

  const footer = 'END:VCALENDAR'

  return [header, vEvents, footer].join('\r\n')
}

/**
 * Triggers a browser download of a .ics file containing all appointments.
 *
 * @param {object[]} appointments
 * @param {string}   ownerName
 */
export function downloadIcsFile(appointments, ownerName = 'Flow') {
  const content  = appointmentsToIcal(appointments, ownerName)
  const blob     = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url      = URL.createObjectURL(blob)

  const anchor      = document.createElement('a')
  anchor.href       = url
  anchor.download   = 'flow-calendar.ics'
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()

  /* Clean up */
  setTimeout(() => {
    URL.revokeObjectURL(url)
    document.body.removeChild(anchor)
  }, 200)
}
