
import { create } from 'zustand'
import type { DesignColors, DesignState } from '../types/design'

interface DesignActions {
  update: (patch: Partial<DesignState>) => void
  setColor: (key: keyof DesignColors, value: string) => void
  reset: () => void
}

export type DesignStore = DesignState & DesignActions

const initial: DesignState = {
  sport: 'football',
  cut: 'men',
  audience: 'men',
  garment: 'tshirt',
  pattern: 'solid',
  colors: {
    primary: '#7a1f2b',
    secondary: '#f4f4f4',
    trim: '#111111',
    text: '#f4f4f4',
    side: '#802631',
  },
  logo: null,
  logoCenter: null,
  logoRight: null,
  name: 'KHAN',
  nameStyle: 'straight',
  number: '10',
}

export const useDesignStore = create<DesignStore>((set) => ({
  ...initial,
  update: (patch) => set(patch),
  setColor: (key, value) =>
    set((s) => ({ colors: { ...s.colors, [key]: value } })),
  reset: () => set(initial),
}))

/** Returns only the design data (no functions). */
export const selectDesign = (s: DesignStore): DesignState => ({
  sport: s.sport,
  cut: s.cut,
  audience: s.audience,
  garment: s.garment,
  pattern: s.pattern,
  colors: s.colors,
  logo: s.logo,
  logoCenter: s.logoCenter,
  logoRight: s.logoRight,
  name: s.name,
  nameStyle: s.nameStyle,
  number: s.number,
})
