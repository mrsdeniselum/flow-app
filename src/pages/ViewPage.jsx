import useSettingsStore from '../store/settingsStore'
import CalendarView from '../components/CalendarView'

export default function ViewPage() {
  const ownerName = useSettingsStore((s) => s.ownerName)

  return (
    <div className="flex flex-col min-h-dvh bg-[#0f172a] text-slate-50">

      {/* ── Observer banner ── */}
      <div className="w-full bg-slate-800/80 border-b border-slate-700 px-4 py-2.5">
        <div className="max-w-3xl mx-auto flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0" />
          <p className="text-xs text-slate-300 font-medium">
            Viewing{' '}
            <span className="text-white font-semibold">{ownerName}</span>
            's Flow —{' '}
            <span className="text-amber-400">read only</span>
          </p>
        </div>
      </div>

      {/* ── Header ── */}
      <header className="w-full px-4 bg-[#0f172a]/95 backdrop-blur-sm border-b border-slate-800">
        <div className="max-w-3xl mx-auto flex items-center gap-3 h-14">
          <div className="w-8 h-8 rounded-xl bg-[#185FA5] flex items-center justify-center flex-shrink-0">
            <span className="text-base font-extrabold text-white">F</span>
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-lg font-bold text-white tracking-tight">Flow</span>
            <span className="text-[10px] font-medium tracking-widest uppercase text-[#2d7dd2] -mt-0.5">
              Your daily navigator
            </span>
          </div>
        </div>
      </header>

      {/* ── Read-only calendar ── */}
      <main className="flex-1 max-w-3xl mx-auto w-full px-4 pt-5 pb-12">
        <CalendarView readOnly />
      </main>
    </div>
  )
}
