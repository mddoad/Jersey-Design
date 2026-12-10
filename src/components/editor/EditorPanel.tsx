import { useState } from 'react'
import Button from '../ui/Button'
import ColorControls from './Colorcontrols'
import PoloColorControls from './PoloColorControls'
import PoloPatternPicker from './PoloPatternPicker'
import HoodieEditor from './HoodieEditor'
import LogoUploader from './LogoUploader'
import HoodieImageUploader from './HoodieImageUploader'
import SweatshirtEditor from './SweatshirtEditor'
import SweatshirtImageUploader from './SweatshirtImageUploader'
import PatternPicker from './PatternPicker'
import TextControls from './TextControls'
import { JERSEY_SIZES, type JerseySize } from '../../store/cartStore'
import { useDesignStore } from '../../store/designStore'

interface Props {
  onAddToCart: (size: JerseySize, quantity: number) => void
  onDownload: () => void
  onGetLink?: () => void
  message: string
  shareUrl?: string
  showShareLink?: boolean
  onCopyLink?: () => void
}

const panelClass =
  'h-[45%] w-full overflow-y-auto overflow-x-hidden border-t border-slate-200 bg-white p-4 ' +
  'md:h-full md:w-[340px] md:border-l md:border-t-0'

export default function EditorPanel({
  onAddToCart,
  onDownload,
  onGetLink,
  message,
  shareUrl,
  showShareLink,
  onCopyLink,
}: Props) {
  const garment = useDesignStore((state) => state.garment)

  const garmentLabels: Record<string, string> = {
    tshirt: 'T-Shirt',
    polo: 'Polo Shirt',
    hoodie: 'Hoodie',
    sweatshirt: 'Sweatshirt',
  }

  const garmentLabel = garment
    ? garmentLabels[garment] ?? 'Clothing'
    : 'Clothing'

  const isPolo = garment === 'polo'
  const isHoodie = garment === 'hoodie'
  const isSweatshirt = garment === 'sweatshirt'

  const [size, setSize] = useState<JerseySize>('M')
  const [quantity, setQuantity] = useState(1)

  return (
    <aside className={panelClass}>
      <h1 className="text-base font-semibold">
        Design your {garmentLabel}
      </h1>

      {isPolo ? (
        <>
          <PoloPatternPicker />
          <PoloColorControls />
        </>
      ) : isHoodie ? (
        <>
          <HoodieEditor />
          <LogoUploader />
          <HoodieImageUploader />
          <TextControls />
        </>
      ) : isSweatshirt ? (
        <>
          <SweatshirtEditor />
          <LogoUploader />
          {useDesignStore.getState().audience !== 'women' && (
            <SweatshirtImageUploader />
          )}
        </>
      ) : (
        <>
          <PatternPicker />
          <ColorControls />
          <LogoUploader />
          <TextControls />
        </>
      )}

      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Size
        </p>

        <div className="flex flex-wrap gap-1.5">
          {JERSEY_SIZES.map((s) => (
            <button
              key={s}
              onClick={() => setSize(s)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                size === s
                  ? 'border-[#7a1f2b] bg-[#7a1f2b] text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <p className="mb-1.5 mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Quantity
        </p>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-lg font-bold text-slate-600 hover:bg-slate-100"
          >
            −
          </button>

          <input
            type="number"
            min={1}
            value={quantity}
            onChange={(e) =>
              setQuantity(Math.max(1, Number(e.target.value) || 1))
            }
            className="h-8 w-16 rounded-lg border border-slate-300 text-center text-sm"
            aria-label="Quantity"
          />

          <button
            onClick={() => setQuantity((q) => q + 1)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-lg font-bold text-slate-600 hover:bg-slate-100"
          >
            +
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-2">
        <Button
          variant="primary"
          onClick={() => onAddToCart(size, quantity)}
        >
          🛒 Add to cart — {quantity}× {size}
        </Button>

        {onGetLink && (
          <Button variant="secondary" onClick={onGetLink}>
            Get Link
          </Button>
        )}

        <Button onClick={onDownload}>
          Download preview PNG
        </Button>
      </div>

      {shareUrl && showShareLink && (
        <div className="mt-3 rounded-xl border border-green-200 bg-green-50 p-3">
          <p className="mb-2 text-sm font-semibold text-green-800">
            Share link ready!
          </p>

          <div className="flex items-center gap-2">
            <input
              readOnly
              value={shareUrl}
              className="min-w-0 flex-1 rounded-lg border border-green-200 bg-white px-2 py-2 text-xs"
              aria-label="Share link"
            />

            {onCopyLink && (
              <Button variant="primary" onClick={onCopyLink}>
                Copy Link
              </Button>
            )}
          </div>
        </div>
      )}

      {message && (
        <p className="mt-3 text-sm text-slate-600">
          {message}
        </p>
      )}
    </aside>
  )
}
