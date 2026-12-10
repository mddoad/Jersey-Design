
export type PatternId =
  | 'solid'
  | 'hoops'
  | 'stripes'
  | 'sash'
  | 'chevron'
  | 'split'

export type PoloPatternId =
  | 'classic-solid'
  | 'two-tone'
  | 'contrast-panels'
  | 'horizontal-blocks'

export type HoodiePatternId =
  | 'solid'
  | 'custom'
  | 'color-block'

export type SweatshirtPatternId =
  | 'solid'
  | 'custom'
  | 'color-block'

export type NameStyle = 'straight' | 'curved'

export type Audience = 'men' | 'women'
export type GarmentType = 'tshirt' | 'polo' | 'hoodie' | 'sweatshirt'

export interface DesignColors {
  primary: string
  secondary: string
  trim: string
  text: string
  side: string

  poloFront: string
  poloBack: string
  poloUpper: string
  poloLower: string
  poloCollar: string
  poloButton: string
  poloPocket: string
  poloPlacket: string
  poloSide: string

  hoodieBody: string
  hoodieBack: string
  hoodieHood: string
  hoodieSleeve: string
  hoodiePocket: string
  hoodieCuff: string
  hoodieDrawstring: string

  sweatshirtFront: string
  sweatshirtBack: string
  sweatshirtSleeve: string
  sweatshirtCuff: string
  sweatshirtNeck: string
  sweatshirtHem: string
  sweatshirtStripe: string

  // Women's sweatshirt colors
  womenSweatshirtFront: string
  womenSweatshirtBack: string
  womenSweatshirtSleeve: string
  womenSweatshirtCuff: string
  womenSweatshirtNeck: string
  womenSweatshirtHem: string
}

export interface DesignState {
  sport: string
  cut: string
  audience?: Audience
  garment?: GarmentType

  pattern: PatternId
  poloPattern?: PoloPatternId
  hoodiePattern?: HoodiePatternId
  sweatshirtPattern?: SweatshirtPatternId
  womenSweatshirtPattern?: SweatshirtPatternId

  colors: DesignColors

  logo: string | null
  logoCenter: string | null
  logoRight: string | null

  hoodieFrontImage: string | null
  hoodieBackImage: string | null

  sweatshirtFrontImage: string | null
  sweatshirtBackImage: string | null

  // Women's sweatshirt artwork
  womenSweatshirtFrontImage: string | null
  womenSweatshirtBackImage: string | null

  name: string
  nameStyle: NameStyle
  number: string
}
