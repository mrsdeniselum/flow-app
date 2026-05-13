import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Header from './components/Header.jsx'
import BottomNav from './components/BottomNav.jsx'
import AppointmentForm from './components/AppointmentForm.jsx'
import CalendarView from './components/CalendarView.jsx'
import ViewPage from './pages/ViewPage.jsx'
import SettingsPage from './pages/SettingsPage.jsx'
import useAppointmentStore from './store/appointmentStore.js'
import { toLocalDateString } from './utils/dateHelpers.js'

/* ─────────────────────────────────────────
   Main app shell
───────────────────────────────────────── */
const DESK_TABS = [
  { id: 'calendar', label: 'Calendar' },
  { id: 'add',      label: '+ New' },
  { id: 'settings', label: 'Settings' },
]

function AppShell() {
  const [tab, setTab]                 = useState('calendar')
  const [prefillDate, setPrefillDate] = useState(null)

  const fetchFromSupabase    = useAppointmentStore((s) => s.fetchFromSupabase)
  const subscribeToRealtime  = useAppointmentStore((s) => s.subscribeToRealtime)

  useEffect(() => {
    // Load latest data from Supabase on mount (falls back to localStorage if offline)
    fetchFromSupabase()
    // Subscribe to real-time changes; returned fn cleans up on unmount
    const unsubscribe = subscribeToRealtime()
    return () => unsubscribe?.()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function handleAddFromCalendar(day) {
    setPrefillDate(toLocalDateString(day))
    setTab('add')
  }

  function handleFormSuccess() {
    setTab('calendar')
    setPrefillDate(null)
  }

  return (
    <div className="flex flex-col min-h-dvh bg-[#0f172a] text-slate-50 overflow-x-hidden">
      <Header />

      {/* Desktop top tab bar */}
      <nav className="hidden md:block sticky top-16 z-40 bg-[#0f172a]/95 backdrop-blur-sm border-b border-slate-800">
        <div className="max-w-3xl mx-auto flex px-4">
          {DESK_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={[
                'min-h-[44px] px-5 text-sm font-semibold border-b-2 transition-colors duration-150',
                tab === t.id
                  ? 'border-[#185FA5] text-white'
                  : 'border-transparent text-slate-500 hover:text-slate-300',
              ].join(' ')}
            >
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      {/* Page content */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 pt-5 pb-[calc(80px+env(safe-area-inset-bottom,0px))] md:pb-12 overflow-x-hidden">

        {tab === 'calendar' && (
          <div className="animate-fade-in">
            <CalendarView onAddAppointment={handleAddFromCalendar} />
          </div>
        )}

        {tab === 'add' && (
          <div className="animate-slide-up">
            <h2 className="text-lg font-semibold text-slate-200 mb-4">New Appointment</h2>
            <AppointmentForm
              onSuccess={handleFormSuccess}
              initial={prefillDate ? { startDate: prefillDate, endDate: prefillDate } : undefined}
            />
          </div>
        )}

        {tab === 'settings' && (
          <div className="animate-fade-in">
            <h2 className="text-lg font-semibold text-slate-200 mb-5">Settings</h2>
            <SettingsPage />
          </div>
        )}
      </main>

      {/* Mobile bottom nav */}
      <BottomNav tab={tab} setTab={setTab} />
    </div>
  )
}

/* ─────────────────────────────────────────
   Router
───────────────────────────────────────── */
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Read-only observer view — no auth needed */}
        <Route path="/view" element={<ViewPage />} />

        {/* Everything else → main app (no login) */}
        <Route path="/*" element={<AppShell />} />
      </Routes>
    </BrowserRouter>
  )
}
