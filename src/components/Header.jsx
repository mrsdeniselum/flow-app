import { format } from 'date-fns'

export default function Header() {
  const today = new Date()
  const dayName = format(today, 'EEEE')
  const dateStr = format(today, 'MMMM d, yyyy')

  return (
    <header className="w-full px-4 pt-[env(safe-area-inset-top,0px)] bg-[#0f172a]/95 backdrop-blur-sm border-b border-slate-800 sticky top-0 z-50">
      <div className="max-w-xl mx-auto flex items-center justify-between h-16">

        {/* Brand */}
        <div className="flex flex-col leading-tight">
          <span className="text-2xl font-bold tracking-tight text-white">
            Flow
          </span>
          <span className="text-[11px] font-medium tracking-widest uppercase text-[#2d7dd2]">
            Your daily navigator
          </span>
        </div>

        {/* Date chip */}
        <div className="flex flex-col items-end">
          <span className="text-sm font-semibold text-slate-200">{dayName}</span>
          <span className="text-[11px] text-slate-500">{dateStr}</span>
        </div>

      </div>
    </header>
  )
}
