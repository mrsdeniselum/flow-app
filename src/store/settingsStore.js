import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * Persisted app settings — just the owner name for now.
 * Used in the observer banner and the Settings page.
 */
const useSettingsStore = create(
  persist(
    (set) => ({
      ownerName: 'Denise',
      setOwnerName: (name) => set({ ownerName: name.trim() || 'Owner' }),
    }),
    { name: 'flow-settings' }
  )
)

export default useSettingsStore
