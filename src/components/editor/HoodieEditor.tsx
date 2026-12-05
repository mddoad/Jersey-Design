
import Section from '../ui/Section'
import Button from '../ui/Button'
import { COLORS } from '../../data/catalog'
import { useDesignStore } from '../../store/designStore'
import type { DesignColors } from '../../types/design'

const HOODIE_FIELDS: {
  key: keyof DesignColors
  label: string
}[] = [
  { key: 'hoodieBody', label: 'Front Body' },
  { key: 'hoodieBack', label: 'Back Body' },
  { key: 'hoodieHood', label: 'Hood' },
  { key: 'hoodieSleeve', label: 'Sleeves' },
  { key: 'hoodiePocket', label: 'Kangaroo Pocket' },
  { key: 'hoodieCuff', label: 'Cuffs' },
  { key: 'hoodieDrawstring', label: 'Drawstring' },
]

const HOODIE_DESIGNS = [
  { id: 'solid', label: 'Solid' },
  { id: 'two-tone', label: 'Two-Tone' },
  { id: 'contrast', label: 'Contrast' },
  { id: 'color-block', label: 'Color Block' },
]

export default function HoodieEditor() {
  const colors = useDesignStore((state) => state.colors)
  const setColor = useDesignStore((state) => state.setColor)

  const hoodiePattern = useDesignStore(
    (state) => state.hoodiePattern ?? 'solid',
  )

  const update = useDesignStore((state) => state.update)

  return (
    <>
      <Section title="Hoodie Designs">
        <div className="grid grid-cols-2 gap-2">
          {HOODIE_DESIGNS.map((item) => (
            <Button
              key={item.id}
              variant={
                hoodiePattern === item.id
                  ? 'primary'
                  : 'secondary'
              }
              onClick={() =>
                update({ hoodiePattern: item.id } as any)
              }
            >
              {item.label}
            </Button>
          ))}
        </div>
      </Section>

      <Section title="Quick Hoodie Colors">
        <div className="flex flex-wrap gap-2">
          {COLORS.map((color) => (
            <button
              key={color.id}
              title={color.label}
              aria-label={color.label}
              onClick={() => {
                setColor('hoodieBody', color.hex)
                setColor('hoodieBack', color.hex)
              }}
              className="h-7 w-7 rounded-full border-2 border-slate-300"
              style={{ background: color.hex }}
            />
          ))}
        </div>
      </Section>

      <Section title="Hoodie Colors">
        {HOODIE_FIELDS.map((field) => (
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
