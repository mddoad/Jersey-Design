import { useDesignStore } from '../../store/designStore'

function ImageField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string | null
  onChange: (value: string | null) => void
}) {
  const handleFile = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return

    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') onChange(reader.result)
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-800">{label}</p>
          <p className="truncate text-xs text-slate-500">
            {value ? 'Image added' : 'No image added'}
          </p>
        </div>
        <label className="cursor-pointer rounded-lg bg-[#7a1f2b] px-3 py-2 text-xs font-semibold text-white">
          Choose file
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => handleFile(event.target.files?.[0])}
          />
        </label>
      </div>
      {value && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="mt-2 text-xs font-medium text-rose-700"
        >
          Remove image
        </button>
      )}
    </div>
  )
}

export default function SweatshirtImageUploader() {
  const front = useDesignStore((s) => s.sweatshirtFrontImage)
  const back = useDesignStore((s) => s.sweatshirtBackImage)
  const update = useDesignStore((s) => s.update)

  return (
    <section className="mt-4 space-y-3">
      <h2 className="text-sm font-semibold text-slate-800">
        Sweatshirt images
      </h2>
      <ImageField
        label="Front print"
        value={front}
        onChange={(sweatshirtFrontImage) => update({ sweatshirtFrontImage })}
      />
      <ImageField
        label="Back print"
        value={back}
        onChange={(sweatshirtBackImage) => update({ sweatshirtBackImage })}
      />
      <p className="text-xs text-slate-500">
        Images are placed in a centered print area on the upper body, not stretched over the whole sweatshirt.
      </p>
    </section>
  )
}
