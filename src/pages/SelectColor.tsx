
import { useParams } from 'react-router-dom'
import ChoiceCard from '../components/wizard/ChoiceCard'
import WizardLayout from '../components/wizard/WizardLayout'
import { COLORS } from '../data/catalog'

export default function SelectColor() {
  const params = useParams()

  // Support both the new clothing routes and existing sport routes
  const audience = params.audience ?? params.cut ?? 'men'
  const garment = params.garment
  const sport = params.sport ?? 'football'
  const cut = params.cut ?? 'men'

  const isClothingRoute = Boolean(params.audience && params.garment)

  const backTo = isClothingRoute
    ? `/clothing/${audience}`
    : `/sport/${sport}/cut`

  return (
    <WizardLayout
      step={3}
      title="Select your primary color"
      backTo={backTo}
    >
      {COLORS.map((c) => (
        <ChoiceCard
          key={c.id}
          to={
            isClothingRoute
              ? `/clothing/${audience}/${garment}/color/${c.id}`
              : `/sport/${sport}/cut/${cut}/color/${c.id}`
          }
          label={c.label}
          swatch={c.hex}
        />
      ))}
    </WizardLayout>
  )
}
