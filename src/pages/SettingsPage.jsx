import { useState } from 'react'
import useSettingsStore from '../store/settingsStore'
import useAppointmentStore from '../store/appointmentStore'
import { downloadIcsFile } from '../utils/icalExporter'

export default function SettingsPage() {
  const ownerName    = useSettingsStore((s) => s.ownerName)
  const setOwnerName = useSettingsStore((s) => s.setOwnerName)
  const appointments = useAppointmentStore((s) => s.appointments)

  const [nameInput, setNameInput] = useState(ownerName)
  const [nameSaved, setNameSaved] = useState(false)
  const [copied, setCopied]       = useState(false)
  const [exported, setExported]   = useState(false)

  const observerUrl = `${window.location.origin}/view`

  function handleSaveName(e) {
    e.preventDefault()
    if (!nameInput.trim()) return
    setOwnerName(nameInput)
    setNameSaved(true)
    setTimeout(() => setNameSaved(false), 2000)
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(observerUrl)
    } catch {
      const el = Object.assign(document.createElement('input'), { value: observerUrl })
      document.body.appendChild(el); el.select(); document.execCommand('copy'); document.body.removeChild(el)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  function handleExportIcs() {
    downloadIcsFile(appointments, ownerName)
    setExported(true)
    setTimeout(() => setExported(false), 3000)
  }

  return (
    <div className="flex flex-col gap-6 w-full max-w-xl mx-auto pb-6">

      {/* ── Your name ── */}
      <Section title="Your name">
        <form onSubmit={handleSaveName} className="flex flex-col gap-3">
          <p className="text-sm text-slate-400 leading-relaxed">
            Your name appears in the observer banner when someone views your shared calendar link.
          </p>
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="e.g. Denise"
            maxLength={40}
            className={inputCls}
          />
          <Btn type="submit" variant={nameSaved ? 'success' : 'secondary'}>
            {nameSaved ? '✓ Name saved' : 'Save name'}
          </Btn>
        </form>
      </Section>

      {/* ── Observer / read-only link ── */}
      <Section title="Share — read-only view">
        <p className="text-sm text-slate-400 mb-3 leading-relaxed">
          Share this link with anyone who should be able to{' '}
          <span className="text-slate-200">see</span> your schedule — no login required.
        </p>
        <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 mb-3 min-w-0">
          <span className="text-xs text-slate-400 font-mono truncate flex-1 select-all min-w-0">
            {observerUrl}
          </span>
          <span className="flex-shrink-0 w-2 h-2 rounded-full bg-amber-400" />
          <span className="text-[10px] text-amber-400 flex-shrink-0">read only</span>
        </div>
        <Btn variant={copied ? 'success' : 'primary'} onClick={handleCopyLink}>
          {copied ? '✓ Link copied!' : '🔗  Copy observer link'}
        </Btn>
      </Section>

      {/* ── Apple Calendar sync ── */}
      <Section title="Optional: sync to Apple Calendar" titleRight={<Badge>Optional</Badge>}>
        <div className="flex flex-col gap-1.5 mb-4">
          <button
            type="button"
            onClick={handleExportIcs}
            disabled={appointments.length === 0}
            className={[
              'w-full min-h-[52px] rounded-2xl font-bold text-sm transition-all duration-150 flex items-center justify-center gap-2.5 active:scale-[0.97]',
              exported
                ? 'bg-emerald-500 text-white'
                : appointments.length === 0
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                : 'bg-white text-slate-900 hover:bg-slate-100 shadow-lg',
            ].join(' ')}
          >
            {exported
              ? <><CheckIcon className="w-4 h-4" /> File downloaded!</>
              : <><AppleIcon className="w-5 h-5 flex-shrink-0" /> Export to Apple Calendar</>}
          </button>
          <p className="text-xs text-slate-500 text-center leading-snug">
            {appointments.length === 0
              ? 'Add some appointments first.'
              : 'Tap to download · open the file to import into Apple Calendar.'}
          </p>
        </div>

        {appointments.length > 0 && (
          <div className="flex items-center gap-2 bg-slate-800/60 border border-slate-700/60 rounded-xl px-3 py-2.5 mb-4">
            <span className="text-lg" aria-hidden="true">📅</span>
            <span className="text-xs text-slate-400">
              <span className="text-slate-200 font-semibold">{appointments.length}</span>{' '}
              {appointments.length === 1 ? 'appointment' : 'appointments'} will be exported
            </span>
          </div>
        )}

        <div className="border-t border-slate-800 my-1" />

        <div className="flex flex-col gap-1.5 mt-4">
          <button
            type="button"
            disabled
            className="w-full min-h-[48px] rounded-2xl font-semibold text-sm flex items-center justify-center gap-2.5 bg-slate-800/60 text-slate-500 border border-slate-700/60 cursor-not-allowed"
          >
            <LinkIcon className="w-4 h-4 flex-shrink-0" />
            Copy calendar feed URL
            <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#185FA5]/30 text-[#2d7dd2] tracking-wide">
              SOON
            </span>
          </button>
          <p className="text-xs text-slate-600 text-center">
            Live sync (CalDAV) coming in a future update.
          </p>
        </div>
      </Section>

      {/* ── Install on phone ── */}
      <Section title="Install Flow on your phone">
        <p className="text-sm text-slate-400 mb-4 leading-relaxed">
          Add Flow to your home screen for a native app experience — works offline, no browser bar.
        </p>
        <div className="flex flex-col gap-3">
          <InstallCard icon={<AppleIcon className="w-4 h-4 text-slate-300" />} title="iPhone / iPad (Safari)">
            {[
              <>Tap the <b className="text-slate-200 font-semibold">Share</b> button (box with ↑) in Safari</>,
              <>Tap <b className="text-slate-200 font-semibold">"Add to Home Screen"</b></>,
              <>Tap <b className="text-slate-200 font-semibold">"Add"</b> — Flow appears on your home screen</>,
            ]}
          </InstallCard>
          <InstallCard icon={<AndroidIcon className="w-4 h-4 text-slate-300" />} title="Android (Chrome)">
            {[
              <>Tap the <b className="text-slate-200 font-semibold">⋮ menu</b> in Chrome's top-right</>,
              <>Tap <b className="text-slate-200 font-semibold">"Add to Home screen"</b></>,
              <>Tap <b className="text-slate-200 font-semibold">"Add"</b> — Flow is installed</>,
            ]}
          </InstallCard>
        </div>
      </Section>

    </div>
  )
}

/* ─────────────────────────────────────────
   Local sub-components
───────────────────────────────────────── */

const inputCls = 'w-full min-h-[48px] px-4 rounded-xl border border-slate-700 bg-slate-800 text-slate-100 text-base placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:border-[#185FA5] focus:ring-[#185FA5]/30 transition-colors'

function Btn({ type = 'button', variant = 'primary', onClick, children, disabled }) {
  const base = 'w-full min-h-[48px] rounded-xl font-semibold text-sm transition-all duration-150 active:scale-[0.98]'
  const variants = {
    primary:   'bg-[#185FA5] hover:bg-[#2d7dd2] text-white shadow-lg shadow-blue-900/30',
    secondary: 'bg-slate-700 hover:bg-slate-600 text-slate-100',
    success:   'bg-emerald-500 text-white',
  }
  return (
    <button type={type} onClick={onClick} disabled={disabled}
      className={`${base} ${variants[variant] ?? variants.primary}`}>
      {children}
    </button>
  )
}

function Section({ title, titleRight, children }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">{title}</h3>
        {titleRight}
      </div>
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">{children}</div>
    </div>
  )
}

function Badge({ children }) {
  return (
    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-700 text-slate-400 uppercase tracking-wider">
      {children}
    </span>
  )
}

function InstallCard({ icon, title, children }) {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-3">
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <span className="text-sm font-semibold text-slate-200">{title}</span>
      </div>
      <ol className="flex flex-col gap-1.5 pl-1">
        {children.map((step, i) => (
          <li key={i} className="flex gap-2 text-xs text-slate-400">
            <span className="w-4 h-4 rounded-full bg-slate-700 text-slate-300 flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-px">
              {i + 1}
            </span>
            <span className="leading-snug">{step}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/* ── Icons ── */

function AppleIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
    </svg>
  )
}

function AndroidIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M6 18c0 .55.45 1 1 1h1v3.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5V19h2v3.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5V19h1c.55 0 1-.45 1-1V8H6v10zM3.5 8C2.67 8 2 8.67 2 9.5v7c0 .83.67 1.5 1.5 1.5S5 17.33 5 16.5v-7C5 8.67 4.33 8 3.5 8zm17 0c-.83 0-1.5.67-1.5 1.5v7c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5v-7c0-.83-.67-1.5-1.5-1.5zm-4.97-5.84l1.3-1.3c.2-.2.2-.51 0-.71-.2-.2-.51-.2-.71 0l-1.48 1.48A5.84 5.84 0 0 0 12 1.5c-.96 0-1.86.23-2.66.63L7.88.65c-.2-.2-.51-.2-.71 0-.2.2-.2.51 0 .71l1.31 1.31A5.983 5.983 0 0 0 6 7.5h12a5.983 5.983 0 0 0-2.47-5.34zM10 5H9V4h1v1zm5 0h-1V4h1v1z" />
    </svg>
  )
}

function CheckIcon({ className }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <polyline points="4 10 8 14 16 6" />
    </svg>
  )
}

function LinkIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" />
    </svg>
  )
}
