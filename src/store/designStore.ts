import { create } from 'zustand'
import type {
  DesignColors,
  DesignState,
} from '../types/design'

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
  poloPattern: 'classic-solid',
  hoodiePattern: 'solid',
  sweatshirtPattern: 'solid',

  colors: {
    primary: '#7a1f2b',
    secondary: '#f4f4f4',
    trim: '#111111',
    text: '#f4f4f4',
    side: '#802631',

    poloFront: '#7a1f2b',
    poloBack: '#7a1f2b',
    poloUpper: '#f4f4f4',
    poloLower: '#7a1f2b',
    poloCollar: '#111111',
    poloButton: '#f4f4f4',
    poloPocket: '#7a1f2b',
    poloPlacket: '#111111',
    poloSide: '#111111',

    hoodieBody: '#7a1f2b',
    hoodieBack: '#7a1f2b',
    hoodieHood: '#7a1f2b',
    hoodieSleeve: '#7a1f2b',
    hoodiePocket: '#7a1f2b',
    hoodieCuff: '#111111',
    hoodieDrawstring: '#f4f4f4',

    sweatshirtFront: '#7a1f2b',
    sweatshirtBack: '#7a1f2b',
    sweatshirtSleeve: '#7a1f2b',
    sweatshirtCuff: '#111111',
    sweatshirtNeck: '#111111',
    sweatshirtHem: '#111111',
  },

  logo: null,
  logoCenter: null,
  logoRight: null,
  hoodieFrontImage: null,
  hoodieBackImage: null,
  sweatshirtFrontImage: null,
  sweatshirtBackImage: null,
  name: 'KHAN',
  nameStyle: 'straight',
  number: '10',
}

export const useDesignStore = create<DesignStore>((set) => ({
  ...initial,

  update: (patch) => set(patch),

  setColor: (key, value) =>
    set((state) => ({
      colors: {
        ...state.colors,
        [key]: value,
      },
    })),

  reset: () => set(initial),
}))

export const selectDesign = (state: DesignStore): DesignState => ({
  sport: state.sport,
  cut: state.cut,
  audience: state.audience,
  garment: state.garment,
  pattern: state.pattern,
  poloPattern: state.poloPattern,
  hoodiePattern: state.hoodiePattern,
  sweatshirtPattern: state.sweatshirtPattern,
  colors: state.colors,
  logo: state.logo,
  logoCenter: state.logoCenter,
  logoRight: state.logoRight,
  hoodieFrontImage: state.hoodieFrontImage,
  hoodieBackImage: state.hoodieBackImage,
  sweatshirtFrontImage: state.sweatshirtFrontImage,
  sweatshirtBackImage: state.sweatshirtBackImage,
  name: state.name,
  nameStyle: state.nameStyle,
  number: state.number,
})
