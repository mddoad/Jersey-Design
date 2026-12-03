
import Section from '../ui/Section'
import { COLORS } from '../../data/catalog'
import { useDesignStore } from '../../store/designStore'
import type { DesignColors } from '../../types/design'

const POLO_FIELDS: {
  key: keyof DesignColors
  label: string
}[] = [
  { key: 'poloFront', label: 'Front Body' },
  { key: 'poloBack', label: 'Back Body' },
  { key: 'poloSide', label: 'Side Panels' },
  { key: 'poloUpper', label: 'Upper Panel' },
  { key: 'poloLower', label: 'Lower Panel' },
  { key: 'poloCollar', label: 'Collar' },
  { key: 'poloButton', label: 'Buttons' },
  { key: 'poloPocket', label: 'Pocket' },
  { key: 'poloPlacket', label: 'Placket' },
]

export default function PoloColorControls() {
  const colors = useDesignStore((state) => state.colors)
  const setColor = useDesignStore((state) => state.setColor)

  return (
    <>
      <Section title="Quick Polo Colors">
        <div className="flex flex-wrap gap-2">
          {COLORS.map((color) => (
            <button
              key={color.id}
              title={color.label}
              aria-label={color.label}
              onClick={() => {
                setColor('poloFront', color.hex)
                setColor('poloBack', color.hex)
              }}
              className="h-7 w-7 rounded-full border-2 border-slate-300"
              style={{ background: color.hex }}
            />
          ))}
        </div>
      </Section>

      <Section title="Polo Colors">
        {POLO_FIELDS.map((field) => (
          <label
            key={field.key}
            className="my-2 flex items-center gap-3 text-sm"
          >
            <input
              type="color"
              value={colors[field.key] ?? '#111111'}
              onChange={(event) =>
                setColor(field.key, event.target.value)
              }
              className="h-8 w-12 cursor-pointer rounded border border-slate-300"
            />
            {field.label}
          </label>
        ))}
      </Section>
    </>
  )
}
