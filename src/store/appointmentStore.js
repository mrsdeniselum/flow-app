import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase } from '../utils/supabaseClient'

/**
 * Shape of a single appointment (app-side, camelCase):
 * {
 *   id: string (UUID),
 *   title: string,
 *   category: 'work' | 'personal' | 'placeholder',
 *   startDate: string,      // YYYY-MM-DD
 *   endDate: string,        // YYYY-MM-DD
 *   startTime: string,      // HH:MM or ''
 *   endTime: string,        // HH:MM or ''
 *   notes: string,
 *   isPlaceholder: boolean,
 *   createdAt: number,      // Unix ms timestamp
 * }
 *
 * Supabase table columns use snake_case:
 * id, title, category, start_date, end_date, start_time, end_time,
 * notes, is_placeholder, created_at
 */

/* ─────────────────────────────────────────
   Mapping helpers
───────────────────────────────────────── */

function toRow(appt) {
  return {
    id:             appt.id,
    title:          appt.title,
    category:       appt.category,
    start_date:     appt.startDate,
    end_date:       appt.endDate,
    start_time:     appt.startTime || null,
    end_time:       appt.endTime   || null,
    notes:          appt.notes     || null,
    is_placeholder: appt.isPlaceholder ?? false,
    created_at:     appt.createdAt
      ? new Date(appt.createdAt).toISOString()
      : new Date().toISOString(),
  }
}

function fromRow(row) {
  return {
    id:            row.id,
    title:         row.title,
    category:      row.category,
    startDate:     row.start_date,
    endDate:       row.end_date,
    startTime:     row.start_time  ?? '',
    endTime:       row.end_time    ?? '',
    notes:         row.notes       ?? '',
    isPlaceholder: row.is_placeholder,
    createdAt:     new Date(row.created_at).getTime(),
  }
}

/* ─────────────────────────────────────────
   Store
───────────────────────────────────────── */

const useAppointmentStore = create(
  persist(
    (set, get) => ({
      appointments: [],

      /**
       * Fetch all appointments from Supabase.
       * If the request fails (offline / network error), the store keeps
       * whatever was rehydrated from localStorage by the persist middleware.
       */
      async fetchFromSupabase() {
        try {
          const { data, error } = await supabase
            .from('appointments')
            .select('*')
            .order('start_date', { ascending: true })

          if (error) throw error
          set({ appointments: data.map(fromRow) })
        } catch (err) {
          console.warn('[Flow] Supabase fetch failed — using cached local data:', err.message)
        }
      },

      /**
       * Subscribe to real-time Postgres changes on the appointments table.
       * Calling this a second time is a no-op (channel is stored in state).
       * Returns an unsubscribe function for cleanup.
       */
      subscribeToRealtime() {
        if (get()._channel) return () => {}

        const channel = supabase
          .channel('flow-appointments-rt')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'appointments' },
            ({ eventType, new: newRow, old: oldRow }) => {
              set((state) => {
                switch (eventType) {
                  case 'INSERT': {
                    const appt = fromRow(newRow)
                    // Ignore if we already added it optimistically
                    if (state.appointments.some((a) => a.id === appt.id)) return {}
                    return { appointments: [...state.appointments, appt] }
                  }
                  case 'UPDATE':
                    return {
                      appointments: state.appointments.map((a) =>
                        a.id === newRow.id ? fromRow(newRow) : a
                      ),
                    }
                  case 'DELETE':
                    return {
                      appointments: state.appointments.filter((a) => a.id !== oldRow.id),
                    }
                  default:
                    return {}
                }
              })
            }
          )
          .subscribe()

        set({ _channel: channel })

        return () => {
          supabase.removeChannel(channel)
          set({ _channel: null })
        }
      },

      /* ── CRUD ─────────────────────────────── */

      async addAppointment(data) {
        const newAppt = {
          ...data,
          id:        crypto.randomUUID(),
          createdAt: Date.now(),
        }

        // Optimistic update — UI is instant
        set((state) => ({ appointments: [...state.appointments, newAppt] }))

        try {
          const { error } = await supabase.from('appointments').insert(toRow(newAppt))
          if (error) throw error
        } catch (err) {
          console.warn('[Flow] Supabase insert failed — appointment saved locally only:', err.message)
        }
      },

      async editAppointment(id, updates) {
        // Optimistic update
        set((state) => ({
          appointments: state.appointments.map((a) =>
            a.id === id ? { ...a, ...updates } : a
          ),
        }))

        try {
          // get() reflects the post-set state (Zustand set is synchronous)
          const updated = get().appointments.find((a) => a.id === id)
          if (!updated) return
          const { error } = await supabase
            .from('appointments')
            .update(toRow(updated))
            .eq('id', id)
          if (error) throw error
        } catch (err) {
          console.warn('[Flow] Supabase update failed — change saved locally only:', err.message)
        }
      },

      async deleteAppointment(id) {
        // Optimistic update
        set((state) => ({
          appointments: state.appointments.filter((a) => a.id !== id),
        }))

        try {
          const { error } = await supabase.from('appointments').delete().eq('id', id)
          if (error) throw error
        } catch (err) {
          console.warn('[Flow] Supabase delete failed — removal saved locally only:', err.message)
        }
      },
    }),
    {
      name: 'flow-appointments',
      // Only persist the appointments array — never the realtime channel object
      partialize: (state) => ({ appointments: state.appointments }),
    }
  )
)

export default useAppointmentStore
