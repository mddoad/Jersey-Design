
export type PatternId = 'solid' | 'hoops' | 'stripes' | 'sash' | 'chevron' | 'split'
export type NameStyle = 'straight' | 'curved'

export type Audience = 'men' | 'women'
export type GarmentType = 'tshirt' | 'polo' | 'hoodie' | 'sweatshirt'

export interface DesignColors {
  primary: string
  secondary: string
  trim: string
  text: string
  side: string
}

export interface DesignState {
  sport: string
  cut: string

  // New clothing selection fields (optional for old saved designs)
  audience?: Audience
  garment?: GarmentType

  pattern: PatternId
  colors: DesignColors
  logo: string | null
  logoCenter: string | null
  logoRight: string | null
  name: string
  nameStyle: NameStyle
  number: string
}
