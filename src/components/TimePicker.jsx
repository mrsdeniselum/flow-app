/**
 * TimePicker — custom dropdown showing times in 15-minute increments.
 *
 * Uses a native <select> so iOS shows the native scroll-wheel picker,
 * but styles the trigger to match the app design on all platforms.
 *
 * Props:
 *   value:      'HH:MM' | ''    — controlled value; '' means "All day"
 *   onChange:   (val: string) => void
 *   placeholder?: string        — label for the empty option (default "All day")
 *   error?:     boolean
 *   minTime?:   'HH:MM'         — if set, only show slots ≥ minTime
 *   id?:        string
 */

/* Generate all 15-min slots for the full day: 00:00 → 23:45 */
const ALL_SLOTS = (() => {
  const slots = []
  for (let h = 0; h < 24; h++) {
    for (let m = 0; m < 60; m += 15) {
      const hh  = String(h).padStart(2, '0')
      const mm  = String(m).padStart(2, '0')
      const val = `${hh}:${mm}`
      const ampm = h >= 12 ? 'PM' : 'AM'
      const h12  = h % 12 || 12
      const label = m === 0
        ? `${h12}:00 ${ampm}`
        : `${h12}:${mm} ${ampm}`
      slots.push({ value: val, label })
    }
  }
  return slots
})()

export default function TimePicker({
  value       = '',
  onChange,
  placeholder = 'All day',
  error       = false,
  minTime     = '',
  id,
}) {
  const slots = minTime
    ? ALL_SLOTS.filter((s) => s.value > minTime)
    : ALL_SLOTS

  return (
    <div className="relative w-full">
      {/* Native select — invisible but fills the area for interaction */}
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={[
          /* Size / layout */
          'w-full min-h-[48px] px-4 pr-10 rounded-xl border text-base',
          'bg-slate-800 text-slate-100 appearance-none cursor-pointer',
          'focus:outline-none focus:ring-2 transition-colors',
          /* Error or normal border */
          error
            ? 'border-red-500 focus:ring-red-500/40'
            : 'border-slate-700 focus:border-[#185FA5] focus:ring-[#185FA5]/30',
          /* Placeholder colour when empty */
          !value ? 'text-slate-400' : 'text-slate-100',
        ].join(' ')}
      >
        {/* Empty / all-day option */}
        <option value="">{placeholder}</option>

        {slots.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>

      {/* Custom chevron icon (hidden on iOS native picker but looks right elsewhere) */}
      <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
        <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
          <path
            fillRule="evenodd"
            d="M5.22 8.22a.75.75 0 011.06 0L10 11.94l3.72-3.72a.75.75 0 111.06 1.06l-4.25 4.25a.75.75 0 01-1.06 0L5.22 9.28a.75.75 0 010-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </div>
    </div>
  )
}
