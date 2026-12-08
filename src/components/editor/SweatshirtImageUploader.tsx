
import { useState } from 'react'
import type { ChangeEvent } from 'react'
import Section from '../ui/Section'
import { fileToLogoDataUrl } from '../../lib/imageUtils'
import { useDesignStore } from '../../store/designStore'
import type { DesignState } from '../../types/design'

type ImageKey =
  | 'sweatshirtFrontImage'
  | 'sweatshirtBackImage'

interface Slot {
  key: ImageKey
  label: string
}

const SLOTS: Slot[] = [
  {
    key: 'sweatshirtFrontImage',
    label: 'Front print',
  },
  {
    key: 'sweatshirtBackImage',
    label: 'Back print',
  },
]

function MiniSweatshirt() {
  return (
    <svg
      viewBox="0 0 40 40"
      className="h-9 w-9"
      aria-hidden="true"
    >
      {/* Sweatshirt body and sleeves */}
      <path
        d="
          M13 6
          L5 10
          L2 19
          L6 21
          L10 15
          L10 33
          Q10 35 12 35
          H28
          Q30 35 30 33
          V15
          L34 21
          L38 19
          L35 10
          L27 6
          Q20 10 13 6
          Z
        "
        fill="#802631"
        stroke="#802631"
        strokeWidth="1"
        strokeLinejoin="round"
      />

      {/* Neck ribbing */}
      <path
        d="M14 6 Q20 12 26 6"
        fill="none"
        stroke="#ffffff"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Bottom ribbing */}
      <path
        d="M11 32.5 H29"
        fill="none"
        stroke="#ffffff"
        strokeWidth="1"
        opacity="0.65"
      />

      {/* Highlighted front/back print placement */}
      <rect
        x="14.5"
        y="15"
        width="11"
        height="12"
        rx="1"
        fill="#ffffff"
        stroke="#ffffff"
        strokeWidth="0.8"
      />

      {/* Print area marking */}
      <rect
        x="16"
        y="16.5"
        width="8"
        height="9"
        rx="0.5"
        fill="#802631"
        fillOpacity="0.18"
        stroke="#802631"
        strokeWidth="0.8"
        strokeDasharray="1.5 1"
      />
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

function ImageSlot({ slot }: { slot: Slot }) {
  const value = useDesignStore((s) => s[slot.key])
  const update = useDesignStore((s) => s.update)

  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')

  const onChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''

    if (!file) return

    try {
      setError('')

      update({
        [slot.key]: await fileToLogoDataUrl(file),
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

        {/* Mini sweatshirt with highlighted print area */}
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg"
          style={{ background: '#FFFFFF' }}
        >
          <MiniSweatshirt />
        </div>

        {/* Label and filename */}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">
            {slot.label}
          </p>

          <p className="truncate text-xs text-gray-300">
            {value
              ? fileName || 'Image added'
              : 'No image added'}
          </p>
        </div>

        {/* Same preview and Remove layout as LogoUploader */}
        {value ? (
          <div className="flex shrink-0 items-center gap-2">
            <label
              title="Click to replace"
              className="h-9 w-9 cursor-pointer overflow-hidden rounded-md border border-gray-300 bg-white"
              style={{
                backgroundColor: '#FFFFFF',
                backgroundImage: 'none',
              }}
            >
              <img
                src={value}
                alt={`${slot.label} preview`}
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

export default function SweatshirtImageUploader() {
  return (
    <Section title="Sweatshirt images">
      <p className="mb-3 text-xs text-gray-600">
        Upload an image for the front or back print area.
      </p>

      <div className="grid grid-cols-1 gap-2">
        {SLOTS.map((slot) => (
          <ImageSlot key={slot.key} slot={slot} />
        ))}
      </div>
    </Section>
  )
}
