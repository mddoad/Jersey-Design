export type PatternId = 'solid' | 'hoops' | 'stripes' | 'sash' | 'chevron' | 'split'
export type NameStyle = 'straight' | 'curved'

export interface DesignColors {
  primary: string
  secondary: string
  trim: string // collar and cuffs
  text: string // name, number
  side: string
}

export interface DesignState {
  sport: string
  cut: string
  pattern: PatternId
  colors: DesignColors
  logo: string | null // left chest logo (image as a data URL)
  logoCenter: string | null // center chest logo
  logoRight: string | null // right chest logo
  name: string
  nameStyle: NameStyle
  number: string
}