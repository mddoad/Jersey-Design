import { useState, type ChangeEvent } from 'react'
import { useDesignStore } from '../../store/designStore'
import type { DesignState } from '../../types/design'

type HoodieImageKey = 'hoodieFrontImage' | 'hoodieBackImage'

const IMAGE_SLOTS: {
  key: HoodieImageKey
  label: string
}[] = [
  { key: 'hoodieFrontImage', label: 'Front image' },
  { key: 'hoodieBackImage', label: 'Back image' },
]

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

function HoodieIcon() {
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true">
      <path
        d="M12 7 L5 12 L8 19 L12 16 V34 H28 V16 L32 19 L35 12 L28 7 Q20 12 12 7 Z"
        fill="#802631"
        stroke="#802631"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path
        d="M15 7 Q20 17 25 7"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.5"
      />
    </svg>
  )
}

export default function HoodieImageUploader() {
  const frontImage = useDesignStore((state) => state.hoodieFrontImage)
  const backImage = useDesignStore((state) => state.hoodieBackImage)
  const update = useDesignStore((state) => state.update)

  const [error, setError] = useState<string | null>(null)
  const [fileNames, setFileNames] = useState<
    Record<HoodieImageKey, string>
  >({
    hoodieFrontImage: '',
    hoodieBackImage: '',
  })

  const images: Record<HoodieImageKey, string | null> = {
    hoodieFrontImage: frontImage,
    hoodieBackImage: backImage,
  }

  const handleUpload = (
    key: HoodieImageKey,
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setError('Please select an image file.')
      event.target.value = ''
      return
    }

    if (file.size > 8 * 1024 * 1024) {
      setError('Image size must be 8 MB or less.')
      event.target.value = ''
      return
    }

    const reader = new FileReader()

    reader.onload = () => {
      if (typeof reader.result === 'string') {
        update({ [key]: reader.result } as Partial<DesignState>)
        setFileNames((previous) => ({
          ...previous,
          [key]: file.name,
        }))
        setError(null)
      } else {
        setError('Could not read this image. Please try another file.')
      }
    }

    reader.onerror = () => {
      setError('Could not read this image. Please try again.')
    }

    reader.readAsDataURL(file)
    event.target.value = ''
  }

  const removeImage = (key: HoodieImageKey) => {
    update({ [key]: null } as Partial<DesignState>)
    setFileNames((previous) => ({
      ...previous,
      [key]: '',
    }))
    setError(null)
  }

  return (
    <section className="mt-4 space-y-3">
      <h2 className="text-sm font-semibold text-slate-800">
        Hoodie images
      </h2>

      <div className="grid grid-cols-1 gap-2">
        {IMAGE_SLOTS.map((slot) => {
          const image = images[slot.key]

          return (
            <div
              key={slot.key}
              className="flex items-center gap-3 rounded-xl border border-[#802631] bg-[#802631] p-2.5 shadow-sm"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white">
                <HoodieIcon />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">
                  {slot.label}
                </p>

                <p className="truncate text-xs text-gray-300">
                  {image
                    ? fileNames[slot.key] || 'Image added'
                    : 'No image added'}
                </p>
              </div>

              {image ? (
                <div className="flex shrink-0 items-center gap-2">
                  <label
                    title="Click to replace"
                    className="h-9 w-9 cursor-pointer overflow-hidden rounded-md border border-gray-300 bg-white"
                  >
                    <img
                      src={image}
                      alt={`${slot.label} preview`}
                      className="block h-full w-full object-contain"
                    />

                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(event) =>
                        handleUpload(slot.key, event)
                      }
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => removeImage(slot.key)}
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
                    className="sr-only"
                    onChange={(event) =>
                      handleUpload(slot.key, event)
                    }
                  />
                </label>
              )}
            </div>
          )
        })}
      </div>

      {error && (
        <p className="px-1 text-xs text-red-400">
          {error}
        </p>
      )}
    </section>
  )
}
