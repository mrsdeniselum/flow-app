import { create } from 'zustand'

/**
 * Global app store powered by Zustand.
 * Add slices here as the app grows.
 */
const useAppStore = create((set) => ({
  // Example: theme preference
  theme: 'dark',
  setTheme: (theme) => set({ theme }),
}))

export default useAppStore
