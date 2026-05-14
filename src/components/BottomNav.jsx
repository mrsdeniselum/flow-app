/**
 * BottomNav — fixed mobile bottom navigation bar.
 * Hidden on md+ breakpoint (desktop uses top tabs instead).
 *
 * Props:
 *   tab:     'calendar' | 'add' | 'settings'
 *   setTab:  (id: string) => void
 */
export default function BottomNav({ tab, setTab }) {
  return (
    <nav
      className={[
        'fixed bottom-0 inset-x-0 z-40 md:hidden',
        'bg-slate-950/95 backdrop-blur-md',
        'border-t border-slate-800',
        'pb-[env(safe-area-inset-bottom,0px)]',
      ].join(' ')}
      aria-label="Main navigation"
    >
      <div className="flex items-stretch justify-around px-2">
        <NavItem
          id="calendar"
          label="Calendar"
          active={tab === 'calendar'}
          onPress={() => setTab('calendar')}
        >
          <CalendarIcon />
        </NavItem>

        {/* Centre FAB-style Add button */}
        <div className="flex items-center justify-center px-4">
          <button
            type="button"
            onClick={() => setTab('add')}
            onTouchEnd={(e) => { e.preventDefault(); setTab('add') }}
            aria-label="New appointment"
            className={[
              'w-14 h-14 rounded-full flex items-center justify-center',
              'shadow-lg transition-all duration-150 active:scale-90',
              tab === 'add'
                ? 'bg-[#2d7dd2] shadow-blue-900/60 scale-95'
                : 'bg-[#185FA5] shadow-blue-900/50',
            ].join(' ')}
          >
            <PlusIcon className={tab === 'add' ? 'rotate-45' : ''} />
          </button>
        </div>

        <NavItem
          id="settings"
          label="Settings"
          active={tab === 'settings'}
          onPress={() => setTab('settings')}
        >
          <GearIcon />
        </NavItem>
      </div>
    </nav>
  )
}

function NavItem({ id, label, active, onPress, children }) {
  return (
    <button
      type="button"
      onClick={onPress}
      onTouchEnd={(e) => { e.preventDefault(); onPress() }}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={[
        'flex flex-col items-center justify-center gap-1',
        'min-h-[56px] flex-1 px-2 py-2',
        'transition-colors duration-150',
        active ? 'text-[#2d7dd2]' : 'text-slate-500',
      ].join(' ')}
    >
      <span className={[
        'transition-transform duration-150',
        active ? 'scale-110' : '',
      ].join(' ')}>
        {children}
      </span>
      <span className={[
        'text-[10px] font-medium leading-none transition-colors',
        active ? 'text-[#2d7dd2]' : 'text-slate-600',
      ].join(' ')}>
        {label}
      </span>
    </button>
  )
}

/* ── Icons ── */

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="3" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8"  y1="2" x2="8"  y2="6" />
      <line x1="3"  y1="10" x2="21" y2="10" />
    </svg>
  )
}

function PlusIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" className={`w-7 h-7 transition-transform duration-200 ${className}`} aria-hidden="true">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5"  y1="12" x2="19" y2="12" />
    </svg>
  )
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}
