
import Section from '../ui/Section'
import Button from '../ui/Button'
import { useDesignStore } from '../../store/designStore'
import type { PoloPatternId } from '../../types/design'

const POLO_PATTERNS: {
  id: PoloPatternId
  label: string
  description: string
}[] = [
  {
    id: 'classic-solid',
    label: 'Classic Solid',
    description: 'One color body',
  },
  {
    id: 'two-tone',
    label: 'Two-Tone',
    description: 'Upper and lower colors',
  },
  {
    id: 'contrast-panels',
    label: 'Contrast Panels',
    description: 'Different panel colors',
  },
  {
    id: 'horizontal-blocks',
    label: 'Horizontal Blocks',
    description: 'Horizontal color sections',
  },
]

export default function PoloPatternPicker() {
  const poloPattern = useDesignStore(
    (state) => state.poloPattern ?? 'classic-solid',
  )

  const update = useDesignStore((state) => state.update)

  return (
    <Section title="Polo Designs">
      <div className="grid grid-cols-2 gap-2">
        {POLO_PATTERNS.map((item) => (
          <Button
            key={item.id}
            variant={poloPattern === item.id ? 'primary' : 'secondary'}
            onClick={() => update({ poloPattern: item.id })}
          >
            {item.label}
          </Button>
        ))}
      </div>

      <p className="mt-2 text-xs text-slate-500">
        {POLO_PATTERNS.find((item) => item.id === poloPattern)?.description}
      </p>
    </Section>
  )
}
