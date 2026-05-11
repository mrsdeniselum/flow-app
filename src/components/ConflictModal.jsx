import { useState, useRef, useEffect, useCallback } from 'react'
import { fmt12 } from '../utils/conflictDetector'

const CAT_STRIPE = {
  work:        'bg-blue-500',
  personal:    'bg-emerald-500',
  placeholder: 'bg-amber-500',
}
const CAT_BADGE = {
  work:        'bg-blue-500/20 text-blue-300',
  personal:    'bg-emerald-500/20 text-emerald-300',
  placeholder: 'bg-amber-500/20 text-amber-300',
}
const PERIOD_ICON = {
  Morning:   '🌅',
  Afternoon: '☀️',
  Evening:   '🌆',
}

/**
 * ConflictModal
 *
 * Props:
 *   open            boolean
 *   onClose         () => void
 *   conflictingWith object[]   — appointments that conflict
 *   suggestedSlots  { startTime, endTime, label }[]
 *   onUseSlot       (slot) => void   — user picks a suggested slot
 *   onSaveAnyway    () => void       — user ignores conflicts
 */
export default function ConflictModal({
  open,
  onClose,
  conflictingWith = [],
  suggestedSlots  = [],
  onUseSlot,
  onSaveAnyway,
}) {
  const [selectedSlot, setSelectedSlot] = useState(null)
  const [mounted, setMounted]           = useState(false)
  const startYRef                       = useRef(null)
  const [dragY, setDragY]               = useState(0)

  /* Reset slot selection when modal opens */
  useEffect(() => {
    if (open) {
      setSelectedSlot(null)
      setDragY(0)
      setMounted(true)
    }
  }, [open])

  const handleTransitionEnd = () => {
    if (!open) setMounted(false)
  }

  /* ── Drag-to-dismiss ── */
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
    if (dragY > 90) onClose()
    else setDragY(0)
    startYRef.current = null
  }, [dragY, onClose])

  /* ── Actions ── */
  function handleUseSlot() {
    if (selectedSlot) onUseSlot(selectedSlot)
  }

  function handleSaveAnyway() {
    onSaveAnyway()
  }

  if (!mounted && !open) return null

  const translateY = open ? dragY : '100%'
  const backdropOpacity = open ? Math.max(0, 1 - dragY / 300) : 0

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm transition-opacity duration-300"
        style={{ opacity: backdropOpacity }}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sheet */}
      <div
        onTransitionEnd={handleTransitionEnd}
        className={[
          'fixed bottom-0 inset-x-0 z-50 flex flex-col',
          'bg-slate-900 border-t border-slate-700 rounded-t-3xl',
          'max-h-[92dvh]',
          'transition-transform duration-300 ease-out',
          'pb-[env(safe-area-inset-bottom,0px)]',
        ].join(' ')}
        style={{
          transform: `translateY(${typeof translateY === 'number' ? translateY + 'px' : translateY})`,
        }}
        role="alertdialog"
        aria-modal="true"
        aria-label="Scheduling conflict"
      >
        {/* ── Drag handle ── */}
        <div
          className="flex-shrink-0 flex justify-center pt-3 pb-2 cursor-grab active:cursor-grabbing touch-none"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          <div className="w-10 h-1 rounded-full bg-slate-600" />
        </div>

        {/* ── Header ── */}
        <div className="flex-shrink-0 flex items-start justify-between gap-3 px-5 pt-1 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              {/* Warning icon */}
              <span className="w-7 h-7 rounded-full bg-red-500/20 flex items-center justify-center flex-shrink-0">
                <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-red-400">
                  <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                </svg>
              </span>
              <h2 className="text-base font-bold text-white">Scheduling Conflict</h2>
            </div>
            <p className="text-sm text-slate-400 leading-snug pl-9">
              {conflictingWith.length === 1
                ? 'This overlaps with 1 existing appointment.'
                : `This overlaps with ${conflictingWith.length} existing appointments.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="mt-0.5 w-8 h-8 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors flex-shrink-0"
            aria-label="Dismiss"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
              <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
            </svg>
          </button>
        </div>

        {/* ── Scrollable body ── */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 flex flex-col gap-5">

          {/* Conflicting appointments */}
          <section>
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Conflicts with
            </p>
            <div className="flex flex-col gap-2">
              {conflictingWith.map((a) => (
                <ConflictRow key={a.id} appt={a} />
              ))}
            </div>
          </section>

          {/* Suggested slots */}
          {suggestedSlots.length > 0 && (
            <section>
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Suggested free slots
              </p>
              <div className="flex flex-col gap-2">
                {suggestedSlots.map((slot) => {
                  const isSelected =
                    selectedSlot?.startTime === slot.startTime &&
                    selectedSlot?.endTime   === slot.endTime
                  return (
                    <button
                      key={slot.startTime}
                      type="button"
                      onClick={() => setSelectedSlot(isSelected ? null : slot)}
                      className={[
                        'flex items-center gap-3 w-full min-h-[56px] px-4 rounded-2xl border-2',
                        'text-left transition-all duration-150 active:scale-[0.98]',
                        isSelected
                          ? 'bg-[#185FA5]/20 border-[#185FA5] text-white shadow-lg shadow-blue-900/30'
                          : 'bg-slate-800 border-slate-700 text-slate-200 hover:border-slate-500',
                      ].join(' ')}
                    >
                      {/* Period icon */}
                      <span className="text-xl w-8 text-center flex-shrink-0" aria-hidden="true">
                        {PERIOD_ICON[slot.label] ?? '🕐'}
                      </span>

                      <div className="flex flex-col flex-1 min-w-0">
                        <span className="text-sm font-semibold leading-tight">
                          {fmt12(slot.startTime)} – {fmt12(slot.endTime)}
                        </span>
                        <span className="text-xs text-slate-400 mt-0.5">{slot.label}</span>
                      </div>

                      {/* Selection indicator */}
                      <span
                        className={[
                          'w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-colors',
                          isSelected
                            ? 'border-[#185FA5] bg-[#185FA5]'
                            : 'border-slate-600',
                        ].join(' ')}
                      >
                        {isSelected && (
                          <svg viewBox="0 0 12 12" fill="none" className="w-3 h-3">
                            <polyline
                              points="2,6 5,9 10,3"
                              stroke="white"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        )}
                      </span>
                    </button>
                  )
                })}
              </div>

              {suggestedSlots.length === 0 && (
                <p className="text-sm text-slate-500 py-2 text-center">
                  No free slots found on this day.
                </p>
              )}
            </section>
          )}
        </div>

        {/* ── Action buttons ── */}
        <div className="flex-shrink-0 flex flex-col gap-2 px-5 pt-3 pb-4 border-t border-slate-800">
          <button
            type="button"
            onClick={handleUseSlot}
            disabled={!selectedSlot}
            className={[
              'w-full min-h-[52px] rounded-2xl font-bold text-sm transition-all duration-150',
              selectedSlot
                ? 'bg-[#185FA5] hover:bg-[#2d7dd2] active:scale-[0.97] text-white shadow-lg shadow-blue-900/30'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed',
            ].join(' ')}
          >
            {selectedSlot
              ? `Use ${fmt12(selectedSlot.startTime)} – ${fmt12(selectedSlot.endTime)}`
              : 'Select a slot above'}
          </button>

          <button
            type="button"
            onClick={handleSaveAnyway}
            className="w-full min-h-[48px] rounded-2xl font-semibold text-sm text-slate-400 border border-slate-700 hover:border-slate-500 hover:text-slate-200 active:scale-[0.97] transition-all duration-150"
          >
            Save anyway
          </button>
        </div>
      </div>
    </>
  )
}

/* ─────────────────────────────────────────
   ConflictRow — single conflicting appointment
───────────────────────────────────────── */
function ConflictRow({ appt }) {
  const isAllDay = !appt.startTime
  return (
    <div className="flex gap-3 items-center bg-slate-800/70 border border-slate-700 rounded-xl px-3 py-3 min-h-[56px]">
      {/* Category stripe */}
      <div className={`w-1 self-stretch rounded-full flex-shrink-0 ${CAT_STRIPE[appt.category] ?? 'bg-slate-500'}`} />

      <div className="flex flex-col gap-0.5 flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-slate-100 truncate">{appt.title}</span>
          {appt.isPlaceholder && (
            <span className="text-[10px] px-1.5 py-px rounded border border-amber-500/40 text-amber-400 bg-amber-500/10 flex-shrink-0">
              tentative
            </span>
          )}
        </div>
        <span className="text-xs text-slate-400">
          {isAllDay ? 'All day' : `${fmt12(appt.startTime)} – ${fmt12(appt.endTime)}`}
        </span>
      </div>

      {/* Category badge */}
      <span className={`text-[10px] px-2 py-1 rounded-full font-semibold flex-shrink-0 ${CAT_BADGE[appt.category] ?? ''}`}>
        {appt.category}
      </span>
    </div>
  )
}
