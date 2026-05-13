import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import useAppointmentStore from '../store/appointmentStore'
import { detectConflicts } from '../utils/conflictDetector'
import ConflictModal from './ConflictModal'
import TimePicker from './TimePicker'

const CATEGORIES = [
  {
    id: 'work',
    label: 'Work',
    activeClass:
      'bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-900/40',
    inactiveClass:
      'bg-slate-800 text-blue-400 border-slate-700 hover:border-blue-500 hover:text-blue-300',
  },
  {
    id: 'personal',
    label: 'Personal',
    activeClass:
      'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-900/40',
    inactiveClass:
      'bg-slate-800 text-emerald-400 border-slate-700 hover:border-emerald-500 hover:text-emerald-300',
  },
  {
    id: 'placeholder',
    label: 'Placeholder',
    activeClass:
      'bg-amber-500 text-slate-900 border-amber-500 shadow-lg shadow-amber-900/40',
    inactiveClass:
      'bg-slate-800 text-amber-400 border-amber-700/60 border-dashed hover:border-amber-500 hover:text-amber-300',
  },
]

const EMPTY = {
  title: '',
  category: 'work',
  startDate: '',
  endDate: '',
  startTime: '',
  endTime: '',
  notes: '',
  isPlaceholder: false,
}

/**
 * AppointmentForm
 * Props:
 *   onSuccess?:       () => void     — called after a successful save
 *   initial?:         object         — pre-fill values for edit mode
 *   appointmentId?:   string         — if provided, updates instead of creates
 */
export default function AppointmentForm({ onSuccess, initial, appointmentId }) {
  const appointments   = useAppointmentStore((s) => s.appointments)
  const addAppointment  = useAppointmentStore((s) => s.addAppointment)
  const editAppointment = useAppointmentStore((s) => s.editAppointment)

  const titleRef = useRef(null)

  const [form, setForm]           = useState({ ...EMPTY, ...initial })
  const [errors, setErrors]       = useState({})
  const [saved, setSaved]         = useState(false)

  // When this form mounts (or remounts via key={appt.id}), scroll the Title field
  // into view BEFORE the browser paints — bypassing any stale scrollTop on the
  // parent overflow container. behavior:'instant' prevents a visible scroll animation.
  useLayoutEffect(() => {
    titleRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [])

  // Re-sync form fields whenever a different appointment is loaded.
  // Normally the parent passes key={appt.id} which remounts this component,
  // but this effect is a safety net for any edge case where the same instance
  // receives a different initial prop.
  useEffect(() => {
    if (initial?.id) {
      setForm({ ...EMPTY, ...initial })
      setErrors({})
    }
  }, [initial?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  /* Conflict modal state */
  const [conflictOpen, setConflictOpen]   = useState(false)
  const [pendingPayload, setPendingPayload] = useState(null)
  const [conflictData, setConflictData]   = useState({ conflictingWith: [], suggestedSlots: [] })

  function set(field, value) {
    setForm((f) => ({ ...f, [field]: value }))
    setErrors((e) => ({ ...e, [field]: undefined }))
  }

  function validate() {
    const e = {}
    if (!form.title.trim()) e.title = 'Title is required'
    if (!form.startDate) e.startDate = 'Start date is required'
    if (!form.endDate) e.endDate = 'End date is required'
    if (form.startDate && form.endDate && form.endDate < form.startDate)
      e.endDate = 'End date must be on or after start date'
    if (
      form.startTime && form.endTime &&
      form.startDate === form.endDate &&
      form.endTime < form.startTime
    )
      e.endTime = 'End time must be after start time'
    return e
  }

  function buildPayload(overrides = {}) {
    return {
      title:         form.title.trim(),
      category:      form.category,
      startDate:     form.startDate,
      endDate:       form.endDate,
      startTime:     form.startTime,
      endTime:       form.endTime,
      notes:         form.notes.trim(),
      isPlaceholder: form.isPlaceholder,
      ...overrides,
    }
  }

  function commit(payload) {
    if (appointmentId) {
      editAppointment(appointmentId, payload)
    } else {
      addAppointment(payload)
    }
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
    if (!appointmentId) setForm({ ...EMPTY })
    onSuccess?.()
  }

  function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }

    const payload = buildPayload()
    const result  = detectConflicts(payload, appointments, appointmentId ?? null)

    if (result.hasConflict) {
      setPendingPayload(payload)
      setConflictData({ conflictingWith: result.conflictingWith, suggestedSlots: result.suggestedSlots })
      setConflictOpen(true)
      return
    }

    commit(payload)
  }

  /* User picks a suggested slot — apply times and save */
  function handleUseSlot(slot) {
    setConflictOpen(false)
    const updated = { ...pendingPayload, startTime: slot.startTime, endTime: slot.endTime }
    /* Also update the visible form fields so they match */
    setForm((f) => ({ ...f, startTime: slot.startTime, endTime: slot.endTime }))
    commit(updated)
  }

  /* User ignores conflicts and saves as-is */
  function handleSaveAnyway() {
    setConflictOpen(false)
    commit(pendingPayload)
  }

  return (
    <>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col gap-5 w-full max-w-xl mx-auto px-4 pb-10"
      >
        {/* ── Title ── */}
        <div ref={titleRef}>
          <Field label="Title" error={errors.title} required>
            <input
              type="text"
              placeholder="e.g. Team standup"
              value={form.title ?? ''}
              onChange={(e) => set('title', e.target.value)}
              className={inputCls(errors.title)}
            />
          </Field>
        </div>

        {/* ── Category ── */}
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-slate-300">Category</span>
          <div className="grid grid-cols-3 gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => set('category', cat.id)}
                className={[
                  'min-h-[48px] rounded-xl border-2 text-sm font-semibold transition-all duration-150',
                  form.category === cat.id ? cat.activeClass : cat.inactiveClass,
                  cat.id === 'placeholder' && form.category !== 'placeholder'
                    ? 'border-dashed'
                    : '',
                ].join(' ')}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Dates ── */}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date" error={errors.startDate} required>
            <input
              type="date"
              value={form.startDate}
              onChange={(e) => set('startDate', e.target.value)}
              className={inputCls(errors.startDate)}
            />
          </Field>
          <Field label="End date" error={errors.endDate} required>
            <input
              type="date"
              value={form.endDate}
              onChange={(e) => set('endDate', e.target.value)}
              className={inputCls(errors.endDate)}
            />
          </Field>
        </div>

        {/* ── Times ── */}
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Start time"
            hint="All day if empty"
            error={errors.startTime}
          >
            <TimePicker
              id="startTime"
              value={form.startTime}
              onChange={(v) => {
                set('startTime', v)
                /* Auto-clear end time if it's now before the new start */
                if (form.endTime && v && form.endTime <= v) set('endTime', '')
              }}
              error={!!errors.startTime}
            />
          </Field>
          <Field label="End time" error={errors.endTime}>
            <TimePicker
              id="endTime"
              value={form.endTime}
              onChange={(v) => set('endTime', v)}
              placeholder="End time"
              minTime={form.startTime || ''}
              error={!!errors.endTime}
            />
          </Field>
        </div>

        {/* ── Notes ── */}
        <Field label="Notes">
          <textarea
            rows={3}
            placeholder="Any extra details…"
            value={form.notes}
            onChange={(e) => set('notes', e.target.value)}
            className={[inputCls(), 'resize-none leading-relaxed'].join(' ')}
          />
        </Field>

        {/* ── Placeholder toggle ── */}
        <button
          type="button"
          role="switch"
          aria-checked={form.isPlaceholder}
          onClick={() => set('isPlaceholder', !form.isPlaceholder)}
          className={[
            'flex items-center justify-between w-full min-h-[56px] px-4 rounded-xl border-2 transition-all duration-200',
            form.isPlaceholder
              ? 'bg-amber-500/10 border-amber-500 text-amber-300'
              : 'bg-slate-800/60 border-slate-700 text-slate-400',
          ].join(' ')}
        >
          <div className="flex flex-col items-start text-left">
            <span className="text-sm font-semibold leading-tight">
              Hold this slot (tentative)
            </span>
            <span className="text-[11px] leading-tight mt-0.5 opacity-70">
              Marks this appointment as a placeholder
            </span>
          </div>

          <div
            className={[
              'relative flex-shrink-0 w-12 h-7 rounded-full transition-colors duration-200 ml-3',
              form.isPlaceholder ? 'bg-amber-500' : 'bg-slate-600',
            ].join(' ')}
          >
            <span
              className={[
                'absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200',
                form.isPlaceholder ? 'translate-x-6' : 'translate-x-1',
              ].join(' ')}
            />
          </div>
        </button>

        {/* ── Submit ── */}
        <button
          type="submit"
          className={[
            'w-full min-h-[52px] rounded-2xl font-bold text-base tracking-wide transition-all duration-200 mt-1',
            saved
              ? 'bg-emerald-500 text-white scale-[0.98]'
              : 'bg-[#185FA5] hover:bg-[#2d7dd2] active:scale-[0.97] text-white shadow-lg shadow-blue-900/40',
          ].join(' ')}
        >
          {saved ? '✓ Saved!' : appointmentId ? 'Save Changes' : 'Add to Flow'}
        </button>
      </form>

      {/* ── Conflict Modal ── */}
      <ConflictModal
        open={conflictOpen}
        onClose={() => setConflictOpen(false)}
        conflictingWith={conflictData.conflictingWith}
        suggestedSlots={conflictData.suggestedSlots}
        onUseSlot={handleUseSlot}
        onSaveAnyway={handleSaveAnyway}
      />
    </>
  )
}

/* ── Helpers ── */

function inputCls(error) {
  return [
    'w-full min-h-[48px] px-4 py-2 rounded-xl border bg-slate-800 text-slate-100',
    'placeholder:text-slate-500 focus:outline-none focus:ring-2 transition-colors',
    'text-base', // prevents iOS auto-zoom (≥16px)
    error
      ? 'border-red-500 focus:ring-red-500/40'
      : 'border-slate-700 focus:border-[#185FA5] focus:ring-[#185FA5]/30',
  ]
    .filter(Boolean)
    .join(' ')
}

function Field({ label, hint, error, required, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex items-baseline gap-1.5 text-sm font-medium text-slate-300">
        {label}
        {required && <span className="text-red-400 text-xs">*</span>}
        {hint && <span className="text-slate-500 text-[11px] font-normal">{hint}</span>}
      </label>
      {children}
      {error && (
        <p className="text-red-400 text-xs mt-0.5 pl-1">{error}</p>
      )}
    </div>
  )
}
