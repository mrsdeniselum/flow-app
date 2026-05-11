import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * Shape of a single appointment:
 * {
 *   id: string,
 *   title: string,
 *   category: 'work' | 'personal' | 'placeholder',
 *   startDate: string,   // YYYY-MM-DD
 *   endDate: string,     // YYYY-MM-DD
 *   startTime: string,   // HH:MM or ''
 *   endTime: string,     // HH:MM or ''
 *   notes: string,
 *   isPlaceholder: boolean,
 *   createdAt: number,   // Date.now()
 * }
 */

const useAppointmentStore = create(
  persist(
    (set) => ({
      appointments: [],

      addAppointment: (data) =>
        set((state) => ({
          appointments: [
            ...state.appointments,
            { ...data, id: crypto.randomUUID(), createdAt: Date.now() },
          ],
        })),

      editAppointment: (id, updates) =>
        set((state) => ({
          appointments: state.appointments.map((a) =>
            a.id === id ? { ...a, ...updates } : a
          ),
        })),

      deleteAppointment: (id) =>
        set((state) => ({
          appointments: state.appointments.filter((a) => a.id !== id),
        })),
    }),
    {
      name: 'flow-appointments', // localStorage key
    }
  )
)

export default useAppointmentStore
