import Section from '../ui/Section'
import Button from '../ui/Button'
import { COLORS } from '../../data/catalog'
import { useDesignStore } from '../../store/designStore'
import type { DesignColors, HoodiePatternId } from '../../types/design'

const CUSTOM_FIELDS: {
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

const HOODIE_DESIGNS: { id: HoodiePatternId; label: string }[] = [
  { id: 'solid', label: 'Solid' },
  { id: 'custom', label: 'Custom' },
  { id: 'color-block', label: 'Color Block' },
]

export default function HoodieEditor() {
  const colors = useDesignStore((state) => state.colors)
  const audience = useDesignStore((state) => state.audience)
  const setColor = useDesignStore((state) => state.setColor)
  const hoodiePattern = useDesignStore(
    (state) => state.hoodiePattern ?? 'solid',
  )
  const update = useDesignStore((state) => state.update)

  const setAllColors = (value: string) => {
    CUSTOM_FIELDS.forEach((field) => setColor(field.key, value))
  }

  const setBodyColors = (value: string) => {
    setColor('hoodieBody', value)
    setColor('hoodieBack', value)
  }

  return (
    <>
      <Section title="Hoodie Designs">
        <div className="grid grid-cols-2 gap-2">
          {HOODIE_DESIGNS.map((item) => (
            <Button
              key={item.id}
              variant={hoodiePattern === item.id ? 'primary' : 'secondary'}
              onClick={() => update({ hoodiePattern: item.id })}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </Section>

      {hoodiePattern === 'solid' && (
        <>
          <Section title="Quick Hoodie Colors">
            <div className="flex flex-wrap gap-2">
              {COLORS.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  title={color.label}
                  aria-label={color.label}
                  onClick={() => setAllColors(color.hex)}
                  className="h-7 w-7 rounded-full border-2 border-slate-300"
                  style={{ background: color.hex }}
                />
              ))}
            </div>
          </Section>
          <Section title="Solid Color">
            <label className="my-2 flex items-center gap-3 text-sm">
              <input
                type="color"
                value={colors.hoodieBody}
                onChange={(event) => setAllColors(event.target.value)}
                className="h-8 w-12 cursor-pointer rounded border border-slate-300"
              />
              Entire Hoodie
            </label>
          </Section>
        </>
      )}

      {hoodiePattern === 'custom' && (
        <>
          <Section title="Quick Hoodie Colors">
            <div className="flex flex-wrap gap-2">
              {COLORS.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  title={color.label}
                  aria-label={color.label}
                  onClick={() => setBodyColors(color.hex)}
                  className="h-7 w-7 rounded-full border-2 border-slate-300"
                  style={{ background: color.hex }}
                />
              ))}
            </div>
          </Section>
          <Section title="Hoodie Colors">
            {CUSTOM_FIELDS
              .filter((field) => audience !== 'women' || field.key !== 'hoodiePocket')
              .map((field) => (
              <label
                key={field.key}
                className="my-2 flex items-center gap-3 text-sm"
              >
                <input
                  type="color"
                  value={colors[field.key] ?? '#111111'}
                  onChange={(event) => setColor(field.key, event.target.value)}
                  className="h-8 w-12 cursor-pointer rounded border border-slate-300"
                />
                {field.label}
              </label>
            ))}
          </Section>
        </>
      )}

      {hoodiePattern === 'color-block' && (
        <>
          <Section title="Quick Block Colors">
            <div className="flex flex-wrap gap-2">
              {COLORS.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  title={color.label}
                  aria-label={color.label}
                  onClick={() => setBodyColors(color.hex)}
                  className="h-7 w-7 rounded-full border-2 border-slate-300"
                  style={{ background: color.hex }}
                />
              ))}
            </div>
          </Section>
          <Section title="Color Block Colors">
            <label className="my-2 flex items-center gap-3 text-sm">
              <input
                type="color"
                value={colors.hoodieBack}
                onChange={(event) => setColor('hoodieBack', event.target.value)}
                className="h-8 w-12 cursor-pointer rounded border border-slate-300"
              />
              Upper Block
            </label>
            <label className="my-2 flex items-center gap-3 text-sm">
              <input
                type="color"
                value={colors.hoodieBody}
                onChange={(event) => setColor('hoodieBody', event.target.value)}
                className="h-8 w-12 cursor-pointer rounded border border-slate-300"
              />
              Lower Block
            </label>
          </Section>
          <Section title="Additional Part Colors">
            {CUSTOM_FIELDS.filter((field) =>
                ['hoodieHood', 'hoodieSleeve', 'hoodiePocket', 'hoodieCuff'].includes(field.key) &&
                (audience !== 'women' || field.key !== 'hoodiePocket'),            ).map((field) => (
              <label
                key={field.key}
                className="my-2 flex items-center gap-3 text-sm"
              >
                <input
                  type="color"
                  value={colors[field.key] ?? '#111111'}
                  onChange={(event) => setColor(field.key, event.target.value)}
                  className="h-8 w-12 cursor-pointer rounded border border-slate-300"
                />
                {field.label}
              </label>
            ))}
          </Section>
        </>
      )}
    </>
  )
}
