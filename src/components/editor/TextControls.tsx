
import Section from '../ui/Section'
import { useDesignStore } from '../../store/designStore'

const inputClass = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm'

export default function TextControls() {
  const name = useDesignStore((s) => s.name)
  const nameStyle = useDesignStore((s) => s.nameStyle)
  const number = useDesignStore((s) => s.number)
  const garment = useDesignStore((s) => s.garment)
  const update = useDesignStore((s) => s.update)

  // Hide Name and Number controls for Hoodies only.
  if (garment === 'hoodie') return null

  return (
    <Section title="Name and number (back)">
      <div className="flex gap-2">
        <input
          value={name}
          maxLength={12}
          onChange={(e) => update({ name: e.target.value })}
          className={`${inputClass} min-w-0 flex-1`}
          placeholder="Name"
        />
        <input
          value={number}
          maxLength={2}
          onChange={(e) => update({ number: e.target.value })}
          className={`${inputClass} w-20 shrink-0`}
          placeholder="#"
        />
      </div>
      <div className="mt-3">
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Name style
        </p>
        <div className="grid grid-cols-2 gap-2">
          {(['straight', 'curved'] as const).map((style) => (
            <button
              key={style}
              type="button"
              aria-pressed={nameStyle === style}
              onClick={() => update({ nameStyle: style })}
              className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize transition ${
                nameStyle === style
                  ? 'border-[#7a1f2b] bg-[#7a1f2b] text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
              }`}
            >
              {style}
            </button>
          ))}
        </div>
      </div>
    </Section>
  )
}
