
import { useState } from 'react'
import type { ChangeEvent } from 'react'
import Section from '../ui/Section'
import { fileToLogoDataUrl } from '../../lib/imageUtils'
import { useDesignStore } from '../../store/designStore'
import type { DesignState } from '../../types/design'

type LogoKey = 'logo' | 'logoCenter' | 'logoRight'
type Spot = 'screenLeft' | 'center' | 'screenRight'

interface Slot {
  key: LogoKey
  label: string
  color: string
  spot: Spot
}

const SLOTS: Slot[] = [
  {
    key: 'logo',
    label: 'Left chest',
    color: '#ffffff',
    spot: 'screenRight',
  },
  {
    key: 'logoCenter',
    label: 'Center chest',
    color: '#ffffff',
    spot: 'center',
  },
  {
    key: 'logoRight',
    label: 'Right chest',
    color: '#ffffff',
    spot: 'screenLeft',
  },
]

const SPOT_RECTS: Record<
  Spot,
  { x: number; y: number; w: number; h: number }
> = {
  screenLeft: { x: 12.5, y: 16, w: 5, h: 3 },
  center: { x: 18, y: 14.5, w: 4, h: 5 },
  screenRight: { x: 22.5, y: 16, w: 5, h: 3 },
}

function MiniShirt({
  active,
  color,
}: {
  active: Spot
  color: string
}) {
  return (
    <svg
      viewBox="0 0 40 40"
      className="h-9 w-9"
      aria-hidden="true"
    >
      <path
        d="M12 6 L4 11 L8 17 L12 15 V34 H28 V15 L32 17 L36 11 L28 6 Q20 11 12 6 Z"
        fill="#802631"
        stroke="#802631"
        strokeWidth="1"
        strokeLinejoin="round"
      />

      {(Object.keys(SPOT_RECTS) as Spot[]).map((spot) => {
        const rect = SPOT_RECTS[spot]
        const isActive = spot === active

        return (
          <rect
            key={spot}
            x={rect.x}
            y={rect.y}
            width={rect.w}
            height={rect.h}
            rx="0.8"
            fill={isActive ? color : 'none'}
            stroke={isActive ? color : '#cbd5e1'}
            strokeWidth="0.7"
            strokeDasharray={isActive ? undefined : '1.2 1'}
          />
        )
      })}
    </svg>
  )
}

function UploadIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M10 13V4M6.5 7.5 10 4l3.5 3.5M4 13v2.5A1.5 1.5 0 0 0 5.5 17h9a1.5 1.5 0 0 0 1.5-1.5V13" />
    </svg>
  )
}

function LogoSlot({ slot }: { slot: Slot }) {
  const value = useDesignStore((state) => state[slot.key])
  const update = useDesignStore((state) => state.update)

  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')

  const onChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) return

    try {
      setError('')

      const imageData = await fileToLogoDataUrl(file)

      update({
        [slot.key]: imageData,
      } as Partial<DesignState>)

      setFileName(file.name)
    } catch {
      setError('Could not read that image. Try a PNG or JPG.')
    }
  }

  const remove = () => {
    update({
      [slot.key]: null,
    } as Partial<DesignState>)

    setFileName('')
    setError('')
  }

  return (
    <div className="min-w-0">
      <div className="flex items-center gap-3 rounded-xl border border-[#802631] bg-[#802631] p-2.5 shadow-sm">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg"
          style={{ background: '#FFFFFF' }}
        >
          <MiniShirt
            active={slot.spot}
            color={slot.color}
          />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">
            {slot.label}
          </p>

          <p className="truncate text-xs text-gray-300">
            {value ? fileName || 'Logo added' : 'No logo added'}
          </p>
        </div>

        {value ? (
          <div className="flex shrink-0 items-center gap-2">
            <label
              title="Click to replace"
              className="h-9 w-9 cursor-pointer overflow-hidden rounded-md border border-gray-300 bg-white"
            >
              <img
                src={value}
                alt="Logo preview"
                className="block h-full w-full object-contain"
                style={{
                  backgroundColor: '#FFFFFF',
                  backgroundImage: 'none',
                }}
              />

              <input
                type="file"
                accept="image/*"
                onChange={onChange}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              onClick={remove}
              className="rounded-lg border border-red-400 px-2.5 py-1.5 text-sm font-medium text-red-400 transition hover:bg-red-950"
            >
              Remove
            </button>
          </div>
        ) : (
          <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-white bg-white px-3 py-1.5 text-sm font-medium text-black transition hover:bg-gray-100 focus-within:ring-2 focus-within:ring-white">
            <UploadIcon />
            Choose file

            <input
              type="file"
              accept="image/*"
              onChange={onChange}
              className="sr-only"
            />
          </label>
        )}
      </div>

      {error && (
        <p className="mt-1 px-1 text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  )
}

export default function LogoUploader() {
  const audience = useDesignStore((state) => state.audience)
  const garment = useDesignStore((state) => state.garment)

  const isWomenSweatshirt =
    audience === 'women' && garment === 'sweatshirt'

  const visibleSlots = isWomenSweatshirt
    ? SLOTS.filter((slot) => slot.key !== 'logo')
    : SLOTS

  return (
    <Section title="Logos (chest)">
      <p className="mb-3 text-xs text-gray-600">
        Add a logo to the available chest positions. Left and right are
        from the wearer's point of view.
      </p>

      <div className="grid grid-cols-1 gap-2">
        {visibleSlots.map((slot) => (
          <LogoSlot key={slot.key} slot={slot} />
        ))}
      </div>
    </Section>
  )
}
