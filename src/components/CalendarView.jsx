import { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react'
import {
  startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  eachDayOfInterval, format, isSameMonth, isSameDay,
  isToday, addMonths, subMonths, parseISO, isWithinInterval,
  addDays,
} from 'date-fns'
import useAppointmentStore from '../store/appointmentStore'
import AppointmentForm from './AppointmentForm'

/* ─────────────────────────────────────────
   Colour maps
───────────────────────────────────────── */
const CAT_CHIP = {
  work:        'bg-blue-500/20 text-blue-300 border-blue-500/30',
  personal:    'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  placeholder: 'bg-amber-500/15 text-amber-300 border-amber-500/40 border-dashed',
}
const CAT_DOT = {
  work:        'bg-blue-400',
  personal:    'bg-emerald-400',
  placeholder: 'bg-amber-400',
}
const CAT_BADGE = {
  work:        'bg-blue-500/20 text-blue-300',
  personal:    'bg-emerald-500/20 text-emerald-300',
  placeholder: 'bg-amber-500/20 text-amber-300',
}

/* ─────────────────────────────────────────
   Pure helpers
───────────────────────────────────────── */

/** All dates spanned by an appointment (multi-day support). */
function spannedDates(appt) {
  try {
    const s = parseISO(appt.startDate)
    const e = parseISO(appt.endDate)
    return eachDayOfInterval({ start: s, end: e })
  } catch {
    return []
  }
}

/** Returns appointments that fall on a given Date. */
function apptsByDay(appointments, day) {
  return appointments.filter((a) =>
    spannedDates(a).some((d) => isSameDay(d, day))
  )
}

/**
 * Day status:
 *  'busy'        — has ≥1 non-placeholder appointment
 *  'conflict'    — has ≥2 timed appointments that overlap
 *  'placeholder' — only placeholder appointments
 *  'free'        — nothing
 */
function getDayStatus(dayAppts) {
  if (!dayAppts.length) return 'free'
  const real = dayAppts.filter((a) => !a.isPlaceholder)
  if (real.length >= 2 && hasConflict(real)) return 'conflict'
  if (real.length) return 'busy'
  return 'placeholder'
}

function hasConflict(appts) {
  const timed = appts.filter((a) => a.startTime && a.endTime)
  for (let i = 0; i < timed.length; i++) {
    for (let j = i + 1; j < timed.length; j++) {
      if (timed[i].startTime < timed[j].endTime && timed[j].startTime < timed[i].endTime)
        return true
    }
  }
  return false
}

const STATUS_DOT = {
  free:        'bg-emerald-400',
  busy:        'bg-red-400',
  conflict:    'bg-red-500 ring-2 ring-red-400/40',
  placeholder: 'bg-amber-400',
}
const STATUS_LABEL = {
  free:        { text: 'Free', cls: 'bg-emerald-500/20 text-emerald-300' },
  busy:        { text: 'Busy', cls: 'bg-red-500/20 text-red-300' },
  conflict:    { text: 'Conflict', cls: 'bg-red-600/30 text-red-300' },
  placeholder: { text: 'Placeholder held', cls: 'bg-amber-500/20 text-amber-300' },
}

/** Sorted timed appointments → gaps between them as free windows. */
function getFreeWindows(dayAppts) {
  const timed = dayAppts
    .filter((a) => a.startTime && a.endTime && !a.isPlaceholder)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
  if (timed.length < 2) return []
  const windows = []
  for (let i = 0; i < timed.length - 1; i++) {
    const gap = { from: timed[i].endTime, to: timed[i + 1].startTime }
    if (gap.from < gap.to) windows.push(gap)
  }
  return windows
}

function fmt12(hhmm) {
  if (!hhmm) return ''
  const [h, m] = hhmm.split(':').map(Number)
  const ampm = h >= 12 ? 'pm' : 'am'
  const h12 = h % 12 || 12
  return m === 0 ? `${h12}${ampm}` : `${h12}:${String(m).padStart(2, '0')}${ampm}`
}

/* ─────────────────────────────────────────
   useIsMobile — true when viewport < 768 px
───────────────────────────────────────── */
function useIsMobile() {
  const [mobile, setMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  )
  useEffect(() => {
    const mql = window.matchMedia('(max-width: 767px)')
    const update = (e) => setMobile(e.matches)
    mql.addEventListener('change', update)
    return () => mql.removeEventListener('change', update)
  }, [])
  return mobile
}

/* ─────────────────────────────────────────
   CalendarView (root)
───────────────────────────────────────── */
export default function CalendarView({ onAddAppointment, readOnly = false }) {
  const appointments      = useAppointmentStore((s) => s.appointments)
  const deleteAppointment = useAppointmentStore((s) => s.deleteAppointment)
  const isMobile = useIsMobile()

  const [current, setCurrent]       = useState(new Date())
  const [slideDir, setSlideDir]     = useState('')
  const [selectedDay, setSelectedDay] = useState(null)
  const [editingAppt, setEditingAppt] = useState(null) // appointment being edited

  function goMonth(dir) {
    setSlideDir(dir)
    setCurrent((c) => dir === 'right' ? addMonths(c, 1) : subMonths(c, 1))
  }

  function handleEdit(appt) { setEditingAppt(appt) }

  function handleDelete(id) {
    deleteAppointment(id)
    /* If the deleted appointment was the only one on the selected day, close the sheet */
    if (selectedDay) {
      const remaining = appointments.filter(
        (a) => a.id !== id && apptsByDay([a], selectedDay).length > 0
      )
      if (remaining.length === 0) setSelectedDay(null)
    }
  }

  function closeEdit() { setEditingAppt(null) }

  const dayAppts = selectedDay ? apptsByDay(appointments, selectedDay) : []

  const handleDayClick = useCallback((day) => {
    setSelectedDay((prev) => (prev && isSameDay(prev, day) ? null : day))
  }, [])

  const close = useCallback(() => setSelectedDay(null), [])

  /* Calendar grid days */
  const monthStart = startOfMonth(current)
  const monthEnd   = endOfMonth(current)
  const gridStart  = startOfWeek(monthStart, { weekStartsOn: 0 })
  const gridEnd    = endOfWeek(monthEnd,     { weekStartsOn: 0 })
  const days       = eachDayOfInterval({ start: gridStart, end: gridEnd })

  return (
    /* Desktop: flex row — calendar + side panel */
    <div className="flex flex-col md:flex-row md:gap-4 md:items-start w-full">

      {/* ── Calendar panel ── */}
      <div className="flex-1 min-w-0">
        {/* Month navigation */}
        <div className="flex items-center justify-between mb-3 px-1">
          <NavBtn onClick={() => goMonth('left')} label="Previous month">
            <ChevronLeft />
          </NavBtn>

          <h2 key={format(current, 'yyyy-MM')} className="text-base font-semibold text-slate-100 tracking-wide animate-fade-in">
            {format(current, 'MMMM yyyy')}
          </h2>

          <NavBtn onClick={() => goMonth('right')} label="Next month">
            <ChevronRight />
          </NavBtn>
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 mb-1">
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
            <div key={d} className="text-center text-[11px] font-medium text-slate-500 py-1">
              {d}
            </div>
          ))}
        </div>

        {/* Day grid — re-keyed on month change to trigger slide animation */}
        <div
          key={format(current, 'yyyy-MM')}
          className={[
            'grid grid-cols-7 gap-px bg-slate-800 rounded-2xl overflow-hidden border border-slate-800',
            slideDir === 'right' ? 'animate-slide-left' : 'animate-slide-right',
          ].join(' ')}
        >
          {days.map((day) => {
            const dayA   = apptsByDay(appointments, day)
            const status = getDayStatus(dayA)
            const inMonth = isSameMonth(day, current)
            const today  = isToday(day)
            const sel    = selectedDay && isSameDay(day, selectedDay)

            return (
              <DayCell
                key={day.toISOString()}
                day={day}
                appointments={dayA}
                status={status}
                inMonth={inMonth}
                isToday={today}
                isSelected={sel}
                onClick={() => inMonth && handleDayClick(day)}
              />
            )
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 px-1">
          {[
            { dot: 'bg-emerald-400', label: 'Free' },
            { dot: 'bg-red-400',     label: 'Busy' },
            { dot: 'bg-amber-400',   label: 'Placeholder' },
          ].map(({ dot, label }) => (
            <span key={label} className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <span className={`w-2 h-2 rounded-full ${dot}`} />
              {label}
            </span>
          ))}
        </div>

        {/* Empty state */}
        {appointments.length === 0 && !readOnly && (
          <div className="animate-scale-in mt-8 flex flex-col items-center text-center gap-4 px-4 py-6">
            <div className="w-16 h-16 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-8 h-8 text-slate-500">
                <rect x="3" y="4" width="18" height="18" rx="3" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8"  y1="2" x2="8"  y2="6" />
                <line x1="3"  y1="10" x2="21" y2="10" />
                <line x1="12" y1="14" x2="12" y2="18" />
                <line x1="10" y1="16" x2="14" y2="16" />
              </svg>
            </div>
            <div>
              <p className="text-slate-300 font-semibold text-base leading-snug">
                Your flow starts here
              </p>
              <p className="text-slate-500 text-sm mt-1">
                Add your first appointment to get started.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onAddAppointment?.(new Date())}
              className="flex items-center gap-2 min-h-[48px] px-6 rounded-2xl bg-[#185FA5] hover:bg-[#2d7dd2] active:scale-95 text-white font-semibold text-sm transition-all duration-150 shadow-lg shadow-blue-900/40"
            >
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="w-4 h-4">
                <line x1="10" y1="4" x2="10" y2="16" />
                <line x1="4"  y1="10" x2="16" y2="10" />
              </svg>
              Add first appointment
            </button>
          </div>
        )}
      </div>

      {/* ── Desktop side panel ── */}
      {selectedDay && (
        <aside className="hidden md:flex flex-col w-72 lg:w-80 flex-shrink-0 bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
            <span className="font-semibold text-slate-100 text-sm">
              {format(selectedDay, 'EEEE, MMMM d')}
            </span>
            <button
              onClick={close}
              className="w-7 h-7 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors"
              aria-label="Close"
            >
              ✕
            </button>
          </div>
          <div className="overflow-y-auto max-h-[70vh]">
            <DayDetail
              day={selectedDay}
              appointments={dayAppts}
              onAdd={readOnly ? null : () => onAddAppointment?.(selectedDay)}
              onEdit={readOnly ? null : handleEdit}
              onDelete={readOnly ? null : handleDelete}
              onClose={close}
              readOnly={readOnly}
            />
          </div>
        </aside>
      )}

      {/* ── Mobile bottom sheet — day detail ── */}
      <BottomSheet open={!!selectedDay && !editingAppt} onClose={close}>
        {selectedDay && (
          <DayDetail
            day={selectedDay}
            appointments={dayAppts}
            onAdd={readOnly ? null : () => { close(); onAddAppointment?.(selectedDay) }}
            onEdit={readOnly ? null : handleEdit}
            onDelete={readOnly ? null : handleDelete}
            onClose={close}
            readOnly={readOnly}
          />
        )}
      </BottomSheet>

      {/* ── Edit: full-page on mobile, slide-up sheet on desktop ── */}
      {isMobile
        ? (editingAppt ? <MobileEditPage appt={editingAppt} onClose={closeEdit} /> : null)
        : <EditSheet appt={editingAppt} onClose={closeEdit} />
      }
    </div>
  )
}

/* ─────────────────────────────────────────
   DayCell
───────────────────────────────────────── */
function DayCell({ day, appointments, status, inMonth, isToday, isSelected, onClick }) {
  const MAX_CHIPS = 2
  const extra = appointments.length - MAX_CHIPS

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!inMonth}
      className={[
        'relative flex flex-col items-center pt-1.5 pb-1 min-h-[56px] md:min-h-[72px] transition-colors duration-100 select-none',
        'bg-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#185FA5]',
        inMonth ? 'cursor-pointer' : 'cursor-default opacity-30',
        isSelected ? 'bg-[#185FA5]/20' : inMonth ? 'hover:bg-slate-800' : '',
      ].join(' ')}
      aria-label={format(day, 'MMMM d yyyy')}
    >
      {/* Day number */}
      <span
        className={[
          'w-7 h-7 flex items-center justify-center rounded-full text-sm font-medium transition-colors',
          isToday
            ? 'ring-2 ring-[#185FA5] text-white bg-[#185FA5]/30 font-bold'
            : isSelected
            ? 'bg-[#185FA5] text-white'
            : inMonth
            ? 'text-slate-200'
            : 'text-slate-600',
        ].join(' ')}
      >
        {format(day, 'd')}
      </span>

      {/* Status dot */}
      {inMonth && (
        <span className={`w-1.5 h-1.5 rounded-full mt-0.5 mb-0.5 ${STATUS_DOT[status]}`} />
      )}

      {/* Appointment chips (desktop-ish only — hidden on very small) */}
      <div className="hidden sm:flex flex-col gap-px w-full px-0.5">
        {appointments.slice(0, MAX_CHIPS).map((a) => (
          <span
            key={a.id}
            className={[
              'text-[9px] leading-tight px-1 py-px rounded border truncate max-w-full',
              CAT_CHIP[a.category] ?? CAT_CHIP.work,
            ].join(' ')}
          >
            {a.title}
          </span>
        ))}
        {extra > 0 && (
          <span className="text-[9px] text-slate-500 px-1">+{extra}</span>
        )}
      </div>
    </button>
  )
}

/* ─────────────────────────────────────────
   DayDetail (shared by sheet + panel)
───────────────────────────────────────── */
function DayDetail({ day, appointments, onAdd, onEdit, onDelete, onClose, readOnly = false }) {
  const status     = getDayStatus(appointments)
  const { text, cls } = STATUS_LABEL[status]
  const freeWindows = getFreeWindows(appointments)

  const sorted = [...appointments].sort((a, b) => {
    if (!a.startTime && !b.startTime) return 0
    if (!a.startTime) return 1
    if (!b.startTime) return -1
    return a.startTime.localeCompare(b.startTime)
  })

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 pt-4 pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-widest font-medium">
              {format(day, 'EEEE')}
            </p>
            <h3 className="text-xl font-bold text-slate-100 leading-tight">
              {format(day, 'MMMM d, yyyy')}
            </h3>
          </div>
          <span className={`mt-1 px-2.5 py-1 rounded-full text-xs font-semibold flex-shrink-0 ${cls}`}>
            {text}
          </span>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto px-4 pb-2">

        {/* No appointments */}
        {!appointments.length && (
          <p className="text-slate-500 text-sm py-4 text-center">Nothing scheduled.</p>
        )}

        {/* Appointment list */}
        {sorted.map((a) => (
          <ApptRow
            key={a.id}
            appt={a}
            onEdit={onEdit}
            onDelete={onDelete}
            readOnly={readOnly}
          />
        ))}

        {/* Free windows */}
        {freeWindows.length > 0 && (
          <div className="mt-3 mb-1">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Free windows
            </p>
            <div className="flex flex-col gap-1.5">
              {freeWindows.map((w, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-2"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" />
                  <span className="font-medium">
                    {fmt12(w.from)} – {fmt12(w.to)}
                  </span>
                  <span className="text-emerald-500 text-xs ml-auto">free</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Add button — hidden in read-only mode */}
      {!readOnly && (
        <div className="px-4 pt-2 pb-4 border-t border-slate-800 mt-auto">
          <button
            type="button"
            onClick={onAdd}
            className="w-full min-h-[52px] bg-[#185FA5] hover:bg-[#2d7dd2] active:scale-[0.97] text-white font-semibold rounded-2xl text-sm transition-all duration-150 shadow-lg shadow-blue-900/30"
          >
            + Add appointment here
          </button>
        </div>
      )}
    </div>
  )
}

/* ─────────────────────────────────────────
   ApptRow  — with edit / delete actions
───────────────────────────────────────── */
function ApptRow({ appt, onEdit, onDelete, readOnly }) {
  const [confirming, setConfirming] = useState(false)
  const isAllDay = !appt.startTime

  const stripeColor = appt.category === 'work'
    ? 'bg-blue-500'
    : appt.category === 'personal'
    ? 'bg-emerald-500'
    : 'bg-amber-500'

  return (
    <div
      className={[
        'flex flex-col border-b last:border-b-0 py-2.5 gap-2',
        appt.isPlaceholder ? 'border-amber-900/30' : 'border-slate-800',
      ].join(' ')}
    >
      {/* Main row */}
      <div className="flex gap-3 min-w-0">
        {/* Category stripe */}
        <div className={`w-1 rounded-full flex-shrink-0 self-stretch ${stripeColor}`} />

        {/* Content */}
        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-slate-100 truncate">{appt.title}</span>
            {appt.isPlaceholder && (
              <span className="text-[10px] px-1.5 py-px rounded border border-amber-500/40 text-amber-400 bg-amber-500/10 flex-shrink-0">
                tentative
              </span>
            )}
            <span className={`text-[10px] px-1.5 py-px rounded font-medium flex-shrink-0 ${CAT_BADGE[appt.category] ?? CAT_BADGE.work}`}>
              {appt.category}
            </span>
          </div>

          <span className="text-xs text-slate-400">
            {isAllDay
              ? 'All day'
              : `${fmt12(appt.startTime)}${appt.endTime ? ` – ${fmt12(appt.endTime)}` : ''}`}
            {appt.startDate !== appt.endDate && (
              <span className="ml-1 text-slate-500">
                · ends {format(parseISO(appt.endDate), 'MMM d')}
              </span>
            )}
          </span>

          {appt.notes
            ? <span className="text-xs text-slate-500 mt-0.5 line-clamp-2">{appt.notes}</span>
            : null}
        </div>

        {/* Edit / Delete icon buttons (owner mode only) */}
        {!readOnly && !confirming && (
          <div className="flex items-center gap-1 flex-shrink-0 self-start pt-0.5">
            <button
              type="button"
              onClick={() => onEdit?.(appt)}
              aria-label="Edit appointment"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-[#2d7dd2] hover:bg-[#185FA5]/15 transition-colors"
            >
              <PencilIcon />
            </button>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              aria-label="Delete appointment"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/15 transition-colors"
            >
              <TrashIcon />
            </button>
          </div>
        )}
      </div>

      {/* Delete confirmation row */}
      {confirming && (
        <div className="flex items-center gap-2 pl-4 animate-fade-in">
          <span className="text-xs text-slate-300 flex-1">Delete this appointment?</span>
          <button
            type="button"
            onClick={() => { onDelete?.(appt.id); setConfirming(false) }}
            className="min-h-[32px] px-3 rounded-lg bg-red-500 hover:bg-red-400 active:scale-95 text-white text-xs font-bold transition-all"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="min-h-[32px] px-3 rounded-lg bg-slate-700 hover:bg-slate-600 active:scale-95 text-slate-200 text-xs font-semibold transition-all"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  )
}

/* ─────────────────────────────────────────
   EditSheet — slides up over everything to edit an appointment
───────────────────────────────────────── */
function EditSheet({ appt, onClose }) {
  const open = !!appt
  const startYRef   = useRef(null)
  const scrollRef   = useRef(null)
  const backdropRef = useRef(null)
  const panelRef    = useRef(null)
  const [dragY, setDragY]     = useState(0)
  const [mounted, setMounted] = useState(false)

  // Console log for state verification
  useEffect(() => {
    console.log(open ? '[EditSheet] sheet open' : '[EditSheet] sheet closed')
  }, [open])

  useEffect(() => {
    if (open) {
      setMounted(true)
      setDragY(0)
    } else {
      // iOS Safari: onTransitionEnd is unreliable — force-unmount after the
      // 300 ms slide-out transition plus a small buffer so all overlays are
      // fully cleared and the bottom nav is immediately tappable.
      const t = setTimeout(() => setMounted(false), 350)
      return () => clearTimeout(t)
    }
  }, [open])

  // Reset scroll BEFORE the browser paints, and whenever the appointment changes.
  useLayoutEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = 0
    }
  }, [open, appt?.id])

  // Immediately set pointer-events: none on the DOM nodes the instant close is
  // triggered — before React re-renders — so the bottom nav is tappable right away.
  const handleClose = useCallback(() => {
    if (backdropRef.current) backdropRef.current.style.pointerEvents = 'none'
    if (panelRef.current)    panelRef.current.style.pointerEvents    = 'none'
    onClose()
  }, [onClose])

  const onTouchStart = useCallback((e) => { startYRef.current = e.touches[0].clientY }, [])
  const onTouchMove  = useCallback((e) => {
    const dy = e.touches[0].clientY - (startYRef.current ?? 0)
    if (dy > 0) { setDragY(dy); e.preventDefault() }
  }, [])
  const onTouchEnd   = useCallback(() => {
    if (dragY > 80) handleClose(); else setDragY(0)
    startYRef.current = null
  }, [dragY, handleClose])

  if (!mounted && !open) return null

  const translateY = open ? dragY : '100%'
  const backdropOp = open ? Math.max(0, 1 - dragY / 300) : 0

  return (
    <>
      {/* Backdrop — pointer-events also disabled via React state as a second layer */}
      <div
        ref={backdropRef}
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm transition-opacity duration-300"
        style={{ opacity: backdropOp, pointerEvents: open ? 'auto' : 'none' }}
        onClick={handleClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        onTransitionEnd={() => { if (!open) setMounted(false) }}
        className="fixed bottom-0 inset-x-0 z-50 flex flex-col bg-slate-900 border-t border-slate-700 rounded-t-3xl h-[95dvh] transition-transform duration-300 ease-out pb-[env(safe-area-inset-bottom,0px)]"
        style={{
          transform: `translateY(${typeof translateY === 'number' ? translateY + 'px' : translateY})`,
          pointerEvents: open ? 'auto' : 'none',
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Edit appointment"
      >
        {/* Drag handle */}
        <div
          className="flex-shrink-0 flex justify-center pt-3 pb-1 cursor-grab touch-none"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          <div className="w-10 h-1 rounded-full bg-slate-600" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-2 pb-3 flex-shrink-0 border-b border-slate-800">
          <h2 className="text-base font-bold text-slate-100">Edit Appointment</h2>
          {/* 44×44 minimum tap target; onTouchEnd fires before onClick on iOS Safari */}
          <button
            type="button"
            onClick={handleClose}
            onTouchEnd={(e) => { e.preventDefault(); handleClose() }}
            className="flex items-center justify-center rounded-full text-slate-400 hover:text-white hover:bg-slate-700 active:bg-slate-600 transition-colors"
            style={{ width: 44, height: 44, zIndex: 9999, flexShrink: 0 }}
            aria-label="Close"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
              <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
            </svg>
          </button>
        </div>

        {/* Scrollable form
            iOS Safari flex-scroll fix: flex child needs minHeight:0 so the browser
            knows it can shrink below its content size and actually scroll.
            overflow-y:scroll + -webkit-overflow-scrolling:touch = momentum scrolling.
            touch-action:pan-y lets the browser handle vertical finger drags as scroll. */}
        <div
          ref={scrollRef}
          className="overscroll-contain pt-4"
          style={{
            flex: '1 1 0',
            minHeight: 0,
            height: '100vh',
            maxHeight: '100vh',
            overflowY: 'scroll',
            WebkitOverflowScrolling: 'touch',
            touchAction: 'pan-y',
          }}
        >
          {appt && (
            <AppointmentForm
              key={appt.id}
              initial={appt}
              appointmentId={appt.id}
              onSuccess={handleClose}
            />
          )}
        </div>
      </div>
    </>
  )
}

/* ─────────────────────────────────────────
   MobileEditPage — full-screen edit form for phones (< 768 px)
   Replaces the bottom sheet entirely on mobile so there are no
   overlay / scroll / pointer-event issues with iOS Safari.
───────────────────────────────────────── */
function MobileEditPage({ appt, onClose }) {
  const scrollRef = useRef(null)

  // Log state for debugging
  useEffect(() => {
    console.log('[MobileEditPage] opened appt:', appt?.id)
    return () => console.log('[MobileEditPage] unmounted')
  }, [appt?.id])

  // Reset to top whenever a different appointment loads
  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [appt?.id])

  function handleBack(e) {
    e?.preventDefault()
    e?.stopPropagation()
    onClose()
  }

  return (
    <div
      className="fixed inset-0 flex flex-col bg-[#0f172a]"
      style={{ zIndex: 99999 }}
    >
      {/* ── Top bar — z-index above everything including any lingering overlays ── */}
      <div
        className="flex-shrink-0 relative flex items-center border-b border-slate-800 bg-[#0f172a]"
        style={{
          minHeight: 56,
          paddingTop: 'env(safe-area-inset-top, 0px)',
          zIndex: 99999,
        }}
      >
        {/* Back arrow — 44×44 tap target; onTouchEnd fires before onClick on iOS
            so we call handleBack there too, with prevent+stop to avoid double-fire */}
        <button
          type="button"
          onClick={handleBack}
          onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleBack() }}
          className="absolute left-3 flex items-center justify-center rounded-full text-slate-300 hover:text-white active:bg-slate-700 transition-colors"
          style={{ width: 44, height: 44, zIndex: 99999, touchAction: 'manipulation' }}
          aria-label="Back to calendar"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5" aria-hidden="true">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        <h1 className="w-full text-center text-base font-bold text-slate-100 pointer-events-none select-none">
          Edit Appointment
        </h1>
      </div>

      {/* ── Scrollable form body ──
          flex:1 1 0 + minHeight:0 is the iOS Safari flex-scroll fix.
          overflow-y:scroll + -webkit-overflow-scrolling:touch = momentum scroll.
          touch-action:pan-y tells Safari to pass vertical drags to native scroll. */}
      <div
        ref={scrollRef}
        style={{
          flex: '1 1 0',
          minHeight: 0,
          overflowY: 'scroll',
          WebkitOverflowScrolling: 'touch',
          touchAction: 'pan-y',
          overscrollBehavior: 'contain',
          paddingBottom: 'calc(80px + env(safe-area-inset-bottom, 0px))',
        }}
      >
        {appt && (
          <AppointmentForm
            key={appt.id}
            initial={appt}
            appointmentId={appt.id}
            onSuccess={onClose}
          />
        )}
      </div>
    </div>
  )
}

/* ─────────────────────────────────────────
   Inline SVG icons for ApptRow
───────────────────────────────────────── */
function PencilIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4" aria-hidden="true">
      <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4" aria-hidden="true">
      <path d="M9 2h2a1 1 0 011 1v1H8V3a1 1 0 011-1z" />
      <path d="M4 5h12M6 5l.5 10.5A1.5 1.5 0 008 17h4a1.5 1.5 0 001.5-1.5L14 5" />
      <line x1="10" y1="8" x2="10" y2="14" />
      <line x1="8"  y1="8" x2="8"  y2="14" />
      <line x1="12" y1="8" x2="12" y2="14" />
    </svg>
  )
}

/* ─────────────────────────────────────────
   BottomSheet (mobile only — hidden md+)
───────────────────────────────────────── */
function BottomSheet({ open, onClose, children }) {
  const sheetRef   = useRef(null)
  const backdropRef = useRef(null)
  const startYRef  = useRef(null)
  const [dragY, setDragY]     = useState(0)
  const [visible, setVisible] = useState(false)

  /* Animate in/out */
  useEffect(() => {
    if (open) {
      setVisible(true)
      setDragY(0)
    } else {
      setDragY(0)
      // Fallback unmount after transition in case onTransitionEnd never fires on iOS
      const t = setTimeout(() => setVisible(false), 350)
      return () => clearTimeout(t)
    }
  }, [open])

  // Immediately cut pointer events on both DOM nodes before React re-renders,
  // so the bottom nav Calendar tab is tappable the instant close is triggered.
  const handleClose = useCallback(() => {
    if (backdropRef.current) backdropRef.current.style.pointerEvents = 'none'
    if (sheetRef.current)    sheetRef.current.style.pointerEvents    = 'none'
    onClose()
  }, [onClose])

  /* Touch drag-to-dismiss */
  const onTouchStart = useCallback((e) => {
    startYRef.current = e.touches[0].clientY
  }, [])

  const onTouchMove = useCallback((e) => {
    const dy = e.touches[0].clientY - (startYRef.current ?? 0)
    if (dy > 0) {
      setDragY(dy)
      e.preventDefault()
    }
  }, [])

  const onTouchEnd = useCallback(() => {
    if (dragY > 90) {
      handleClose()
    } else {
      setDragY(0)
    }
    startYRef.current = null
  }, [dragY, handleClose])

  const handleTransitionEnd = () => {
    if (!open) setVisible(false)
  }

  if (!visible && !open) return null

  const translateY = open ? dragY : '100%'
  const opacity    = open ? Math.max(0, 1 - dragY / 300) : 0

  return (
    /* Only rendered on mobile */
    <div className="md:hidden">
      {/* Backdrop — pointer-events also controlled via React state as second layer */}
      <div
        ref={backdropRef}
        className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity duration-300"
        style={{ opacity, pointerEvents: open ? 'auto' : 'none' }}
        onClick={handleClose}
        aria-hidden="true"
      />

      {/* Sheet */}
      <div
        ref={sheetRef}
        onTransitionEnd={handleTransitionEnd}
        className={[
          'fixed bottom-0 inset-x-0 z-50 flex flex-col',
          'bg-slate-900 rounded-t-3xl border-t border-slate-700',
          'max-h-[88dvh] min-h-[40dvh]',
          'transition-transform duration-300 ease-out',
          'pb-[env(safe-area-inset-bottom,0px)]',
        ].join(' ')}
        style={{
          transform: `translateY(${typeof translateY === 'number' ? translateY + 'px' : translateY})`,
          pointerEvents: open ? 'auto' : 'none',
        }}
        role="dialog"
        aria-modal="true"
      >
        {/* Drag handle */}
        <div
          className="flex-shrink-0 flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing touch-none"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          <div className="w-10 h-1 rounded-full bg-slate-600" />
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {children}
        </div>
      </div>
    </div>
  )
}

/* ─────────────────────────────────────────
   Small helpers
───────────────────────────────────────── */
function NavBtn({ onClick, label, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="w-11 h-11 flex items-center justify-center rounded-full text-slate-300 hover:text-white hover:bg-slate-800 active:scale-95 transition-all duration-100"
    >
      {children}
    </button>
  )
}

function ChevronLeft() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  )
}

function ChevronRight() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}
