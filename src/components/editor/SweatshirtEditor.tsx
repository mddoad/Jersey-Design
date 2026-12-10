
import { useDesignStore } from '../../store/designStore'

const colorFields = [
  ['Front body', 'sweatshirtFront'],
  ['Back body', 'sweatshirtBack'],
  ['Sleeves', 'sweatshirtSleeve'],
  ['Cuffs', 'sweatshirtCuff'],
  ['Neck ribbing', 'sweatshirtNeck'],
  ['Bottom hem', 'sweatshirtHem'],
] as const

const colorBlockFields = [
  ['Upper body and upper sleeves', 'sweatshirtBack'],
  ['Lower body and lower sleeves', 'sweatshirtFront'],
  ['Neck ribbing', 'sweatshirtNeck'],
  ['Cuffs', 'sweatshirtCuff'],
  ['Bottom hem', 'sweatshirtHem'],
] as const

const quickColors = [
  '#7a1f2b',
  '#c8102e',
  '#172f59',
  '#2463a6',
  '#176b45',
  '#17191c',
  '#f4f4f4',
  '#f2b705',
]

export default function SweatshirtEditor() {
  const pattern = useDesignStore((s) => s.sweatshirtPattern ?? 'solid')
  const update = useDesignStore((s) => s.update)
  const colors = useDesignStore((s) => s.colors)
  const setColor = useDesignStore((s) => s.setColor)

  const setColorBlockColor = (
    key: (typeof colorBlockFields)[number][1],
    color: string,
  ) => {
    setColor(key, color)

    // The upper color also applies to the upper sleeves.
    if (key === 'sweatshirtBack') {
      setColor('sweatshirtSleeve', color)
    }
  }

  return (
    <div className="mt-4 space-y-4">
      <section>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Sweatshirt designs
        </p>

        <div className="grid grid-cols-2 gap-2">
          {(['solid', 'custom', 'color-block'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => update({ sweatshirtPattern: mode })}
              className={`rounded-lg border px-3 py-2 text-sm capitalize ${
                pattern === mode
                  ? 'border-[#7a1f2b] bg-[#7a1f2b] text-white'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
            >
              {mode === 'color-block' ? 'Color Block' : mode}
            </button>
          ))}
        </div>
      </section>

      <section>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Quick sweatshirt colors
        </p>

        <div className="flex flex-wrap gap-2">
          {quickColors.map((color) => (
            <button
              key={color}
              title={color}
              onClick={() => {
                setColor('sweatshirtFront', color)
                setColor('sweatshirtBack', color)
                setColor('sweatshirtSleeve', color)
                setColor('sweatshirtCuff', color)
                setColor('sweatshirtNeck', color)
                setColor('sweatshirtHem', color)
              }}
              className="h-6 w-6 rounded-full border border-slate-300"
              style={{ backgroundColor: color }}
              aria-label={`Set all sweatshirt parts to ${color}`}
            />
          ))}
        </div>
      </section>

      {pattern === 'solid' ? (
        <section>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Solid color
          </p>

          <label className="flex items-center gap-3 text-sm text-slate-700">
            <input
              type="color"
              value={colors.sweatshirtFront}
              onChange={(event) =>
                setColor('sweatshirtFront', event.target.value)
              }
              className="h-9 w-11 cursor-pointer"
            />
            Entire sweatshirt
          </label>
        </section>
      ) : pattern === 'color-block' ? (
        <section>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Color block parts
          </p>

          <div className="space-y-2">
            {colorBlockFields.map(([label, key]) => (
              <label
                key={key}
                className="flex items-center gap-3 text-sm text-slate-700"
              >
                <input
                  type="color"
                  value={colors[key]}
                  onChange={(event) =>
                    setColorBlockColor(key, event.target.value)
                  }
                  className="h-9 w-11 cursor-pointer"
                />
                {label}
              </label>
            ))}
          </div>

          <div className="mt-4 border-t border-slate-200 pt-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Divider stripe color
            </p>

            <label className="flex items-center gap-3 text-sm text-slate-700">
              <input
                type="color"
                value={colors.sweatshirtStripe}
                onChange={(event) =>
                  setColor('sweatshirtStripe', event.target.value)
                }
                className="h-9 w-11 cursor-pointer"
              />
              Two divider stripes
            </label>
          </div>
        </section>
      ) : (
        <section>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Sweatshirt colors
          </p>

          <div className="space-y-2">
            {colorFields.map(([label, key]) => (
              <label
                key={key}
                className="flex items-center gap-3 text-sm text-slate-700"
              >
                <input
                  type="color"
                  value={colors[key]}
                  onChange={(event) => setColor(key, event.target.value)}
                  className="h-9 w-11 cursor-pointer"
                />
                {label}
              </label>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
