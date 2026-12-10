
import { useEffect, useRef, useState, useCallback } from 'react'
import {
  Link,
  useParams,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import type * as THREE from 'three'
import GarmentViewer, { type View } from '../components/viewer/GarmentViewer'
import EditorPanel from '../components/editor/EditorPanel'
import Button from '../components/ui/Button'
import { COLORS } from '../data/catalog'
import {
  selectDesign,
  useDesignStore,
} from '../store/designStore'
import {
  useCartStore,
  type JerseySize,
} from '../store/cartStore'
import {
  captureThumbnail,
  downloadPng,
} from '../lib/exportImage'
import {
  isBackendEnabled,
  saveDesign,
  updateDesign,
  loadDesign,
  loadDesignVersions,
  restoreDesignVersion,
  type DesignVersion,
} from '../features/saved-designs/designApi'

export default function Editor() {
  const {
    sport = 'football',
    cut = 'men',
    color,
    audience,
    garment,
  } = useParams()

  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const update = useDesignStore((s) => s.update)
  const setColor = useDesignStore((s) => s.setColor)
  const addItem = useCartStore((s) => s.addItem)
  const cartCount = useCartStore((s) => s.items.length)

  const isClothingRoute =
    (audience === 'men' || audience === 'women') &&
    ['tshirt', 'polo', 'hoodie', 'sweatshirt'].includes(garment ?? '')

  // Shared design code
  const [shareCode, setShareCode] = useState(
    searchParams.get('share')?.toUpperCase() ?? '',
  )

  const [view, setView] = useState<View>('front')
  const [autoRotate, setAutoRotate] = useState(false)
  const [message, setMessage] = useState('')
  const [shareUrl, setShareUrl] = useState('')
  const [isUpdating, setIsUpdating] = useState(false)

  // Shared design loading
  const [isLoadingSharedDesign, setIsLoadingSharedDesign] = useState(
    Boolean(searchParams.get('share')),
  )
  const [sharedLoadError, setSharedLoadError] = useState('')

  // Share link visibility
  const [showShareLink, setShowShareLink] = useState(false)

  // Version history
  const [versions, setVersions] = useState<DesignVersion[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)

  // Toast
  const [toast, setToast] = useState<{
    visible: boolean
    text: string
  }>({
    visible: false,
    text: '',
  })

  const glRef = useRef<THREE.WebGLRenderer | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Keep the share code synchronized with the URL.
  useEffect(() => {
    const code = searchParams.get('share')?.toUpperCase() ?? ''

    setShareCode(code)

    if (code) {
      setShareUrl(`${window.location.origin}/#/d/${code}`)
    }
  }, [searchParams])

  // Load the latest shared design from Supabase.
  // This also runs when the shared page is refreshed.
  useEffect(() => {
    if (!shareCode) {
      setIsLoadingSharedDesign(false)
      return
    }

    let cancelled = false

    async function loadSharedDesign() {
      setIsLoadingSharedDesign(true)
      setSharedLoadError('')

      try {
        if (!isBackendEnabled) {
          throw new Error('Backend is not configured.')
        }

        const design = await loadDesign(shareCode)

        if (!design) {
          throw new Error('Shared design not found.')
        }

        if (cancelled) return

        update(design)

        setShareUrl(`${window.location.origin}/#/d/${shareCode}`)
      } catch (error) {
        console.error('Shared design loading error:', error)

        if (!cancelled) {
          setSharedLoadError(
            error instanceof Error
              ? error.message
              : 'Could not load the shared design.',
          )
        }
      } finally {
        if (!cancelled) {
          setIsLoadingSharedDesign(false)
        }
      }
    }

    loadSharedDesign()

    return () => {
      cancelled = true
    }
  }, [shareCode, update])

  // Apply the choices from the URL to the design.
  useEffect(() => {
    if (isClothingRoute) {
      update({
        sport: 'clothing',
        cut: audience!,
        audience: audience as 'men' | 'women',
        garment: garment as 'tshirt' | 'polo' | 'hoodie' | 'sweatshirt',
      })
    } else {
      update({
        sport,
        cut,
        audience: undefined,
        garment: undefined,
      })
    }

    const preset = COLORS.find((c) => c.id === color)
    if (preset) setColor('primary', preset.hex)
  }, [
    sport,
    cut,
    color,
    audience,
    garment,
    isClothingRoute,
    update,
    setColor,
  ])

  const currentDesign = () =>
    selectDesign(useDesignStore.getState())

  const showToast = useCallback((text: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current)

    setToast({ visible: true, text })

    toastTimer.current = setTimeout(
      () => setToast({ visible: false, text: '' }),
      4000,
    )
  }, [])

  // Load version history for the current shared design.
  const refreshHistory = useCallback(async (code: string) => {
    if (!code) return

    setHistoryLoading(true)

    try {
      const history = await loadDesignVersions(code)
      setVersions(history)
    } catch (error) {
      console.error('Version history error:', error)
      setMessage('Could not load version history.')
    } finally {
      setHistoryLoading(false)
    }
  }, [])

  useEffect(() => {
    if (shareCode && isBackendEnabled) {
      refreshHistory(shareCode)
    } else {
      setVersions([])
    }
  }, [shareCode, refreshHistory])

  // Add the current design to cart.
  const handleAddToCart = (size: JerseySize, quantity: number) => {
    if (!glRef.current) return

    addItem({
      thumbnail: captureThumbnail(glRef.current),
      design: currentDesign(),
      size,
      quantity,
    })

    showToast(`Added ${quantity}× size ${size} to cart`)
  }

  // Save a new design or update an existing shared design.
  const handleSave = async () => {
    if (isUpdating || isLoadingSharedDesign) return

    setIsUpdating(true)
    setShowShareLink(false)

    try {
      if (shareCode) {
        // Update existing shared design.
        await updateDesign(shareCode, currentDesign())

        setMessage('Design updated successfully!')
        showToast('Design updated successfully!')

        await refreshHistory(shareCode)
      } else {
        // Save a new design and generate its share code.
        const code = await saveDesign(currentDesign())
        const url = `${window.location.origin}/#/d/${code}`

        setShareCode(code)
        setShareUrl(url)

        // Keep the share code in the URL for future updates.
        const nextUrl = new URL(window.location.href)
        nextUrl.hash = `#/d/${code}`
        window.history.replaceState(null, '', nextUrl)

        // Navigate through the shared design route.
        navigate(`/d/${code}`, { replace: true })

        setMessage('Design saved successfully!')
        showToast('Design saved successfully!')
      }
    } catch (error) {
      console.error('Save design error:', error)

      setMessage(
        error instanceof Error
          ? error.message
          : 'Could not save the design.',
      )
    } finally {
      setIsUpdating(false)
    }
  }

  // Show the share link only when Get Link is clicked.
  const handleGetLink = () => {
    if (!shareCode || !shareUrl) {
      setMessage('Please save your design first.')
      return
    }

    setShowShareLink(true)
    setMessage('')
  }

  // Copy the generated share link.
  const handleCopyLink = async () => {
    if (!shareUrl) return

    try {
      await navigator.clipboard.writeText(shareUrl)
      showToast('Share link copied successfully!')
    } catch (error) {
      console.error('Copy link error:', error)
      setMessage('Could not copy the link. Please copy it manually.')
    }
  }

  // Restore an earlier version as a new latest version.
  const handleRestoreVersion = async (version: DesignVersion) => {
    if (!shareCode || isUpdating) return

    const confirmed = window.confirm(
      `Restore Version ${version.version_number}? Your current design will be saved as an earlier version.`,
    )

    if (!confirmed) return

    try {
      setIsUpdating(true)

      await restoreDesignVersion(shareCode, version.id)

      const restoredDesign = await loadDesign(shareCode)

      if (!restoredDesign) {
        throw new Error('Could not load the restored design.')
      }

      update(restoredDesign)

      setMessage(`Version ${version.version_number} restored successfully!`)
      showToast('Previous version restored!')

      await refreshHistory(shareCode)
      setShowHistory(false)
    } catch (error) {
      console.error('Restore version error:', error)

      setMessage(
        error instanceof Error
          ? error.message
          : 'Could not restore this version.',
      )
    } finally {
      setIsUpdating(false)
    }
  }

  // Show loading screen while shared design is loading.
  if (shareCode && isLoadingSharedDesign) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-lg font-medium text-slate-600">
          Loading shared design...
        </p>
      </main>
    )
  }

  // Show error if shared design cannot be loaded.
  if (shareCode && sharedLoadError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="text-center">
          <h1 className="text-xl font-bold text-slate-900">
            Could not load shared design
          </h1>

          <p className="mt-2 text-slate-600">
            {sharedLoadError}
          </p>

          <Link
            to="/"
            className="mt-5 inline-block rounded-lg bg-[#7a1f2b] px-5 py-3 text-white"
          >
            Back to Home
          </Link>
        </div>
      </main>
    )
  }
  
    const isUnavailableGarment =
      (audience === 'women' &&
        garment !== 'tshirt' &&
        garment !== 'polo' &&
        garment !== 'hoodie' &&
        garment !== 'sweatshirt') ||
      (audience === 'men' &&
        garment !== 'tshirt' &&
        garment !== 'polo' &&
        garment !== 'hoodie' &&
        garment !== 'sweatshirt')


  if (isClothingRoute && isUnavailableGarment) {
    const garmentNames: Record<string, string> = {
      tshirt: 'T-Shirt',
      polo: 'Polo Shirt',
      hoodie: 'Hoodie',
      sweatshirt: 'Sweatshirt',
    }

    return (
      <main className="flex h-full min-h-screen items-center justify-center bg-gradient-to-b from-white to-slate-200 p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-lg">
          <div className="mb-4 text-6xl">👕</div>

          <h1 className="text-3xl font-bold text-slate-900">
            Coming Soon!
          </h1>

          <p className="mt-3 text-slate-600">
            {audience === 'women' ? 'Women' : 'Men'}{' '}
            {garmentNames[garment ?? ''] ?? 'Garment'} 3D model
            is currently being prepared.
          </p>

          <Link
            to={`/clothing/${audience ?? 'men'}`}
            className="mt-6 inline-block rounded-lg bg-[#7a1f2b] px-6 py-3 font-semibold text-white hover:opacity-90"
          >
            Choose Another Garment
          </Link>

          <Link
            to="/"
            className="mt-4 block text-sm text-slate-500 hover:text-slate-800"
          >
            Back to Home
          </Link>
        </div>
      </main>
    )
  }

  return (
    <div className="flex h-full flex-col md:flex-row">
      <div className="relative min-h-0 flex-1 bg-gradient-to-b from-white to-slate-200">
        <GarmentViewer
          view={view}
          autoRotate={autoRotate}
          onGl={(gl) => (glRef.current = gl)}
        />

        <Link
          to={isClothingRoute ? '/clothing' : '/sport'}
          className="absolute left-3 top-3 text-sm text-slate-600"
        >
          &larr; Start over
        </Link>

        <Link
          to="/cart"
          className="absolute right-3 top-3 flex items-center gap-1 text-sm font-medium text-slate-800"
        >
          Cart
          {cartCount > 0 && (
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#7a1f2b] px-1 text-xs font-bold text-white">
              {cartCount}
            </span>
          )}
        </Link>

        {/* Toast notification */}
        {toast.visible && (
          <div className="absolute left-1/2 top-4 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 shadow-lg">
            <span className="text-sm font-medium text-green-800">
              {toast.text}
            </span>

            <button
              onClick={() => {
                if (!glRef.current) return

                handleAddToCart('M', 1)
              }}
              className="ml-1 rounded-lg bg-[#7a1f2b] px-3 py-1 text-xs font-semibold text-white hover:opacity-90"
            >
              Add to Cart
            </button>
          </div>
        )}

        {/* Viewer controls */}
        <div className="absolute bottom-3 left-3 flex flex-wrap gap-2">
          <Button
            variant={view === 'front' ? 'primary' : 'secondary'}
            onClick={() => setView('front')}
          >
            Front
          </Button>

          <Button
            variant={view === 'back' ? 'primary' : 'secondary'}
            onClick={() => setView('back')}
          >
            Back
          </Button>

          <Button
            variant={autoRotate ? 'primary' : 'secondary'}
            onClick={() => setAutoRotate((v) => !v)}
          >
            Auto-rotate
          </Button>

          {shareCode && (
            <Button
              variant="secondary"
              onClick={() => setShowHistory(true)}
            >
              Version History ({versions.length})
            </Button>
          )}

          {isBackendEnabled && (
            <Button
              variant="primary"
              onClick={handleSave}
              disabled={isUpdating || isLoadingSharedDesign}
            >
              {isUpdating ? 'Saving...' : 'Save'}
            </Button>
          )}
        </div>

        {/* Version History Panel */}
        {showHistory && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
            <div className="max-h-[85%] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  Version History
                </h2>

                <button
                  onClick={() => setShowHistory(false)}
                  className="rounded-lg px-3 py-1 text-slate-500 hover:bg-slate-100"
                >
                  Close
                </button>
              </div>

              {historyLoading ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Loading versions...
                </p>
              ) : versions.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No version history found.
                </p>
              ) : (
                <div className="space-y-3">
                  {versions.map((version, index) => (
                    <div
                      key={version.id}
                      className="rounded-xl border border-slate-200 p-3"
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-slate-900">
                          Version {version.version_number}
                        </p>

                        {index === 0 && (
                          <span className="rounded-full bg-green-100 px-2 py-1 text-xs font-semibold text-green-700">
                            Latest
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-xs text-slate-500">
                        {new Date(version.created_at).toLocaleString()}
                      </p>

                      <Button
                        variant="secondary"
                        onClick={() => handleRestoreVersion(version)}
                        disabled={isUpdating || index === 0}
                      >
                        {index === 0
                          ? 'Current Version'
                          : 'Restore this version'}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <EditorPanel
        onAddToCart={handleAddToCart}
        onDownload={() =>
          glRef.current && downloadPng(glRef.current)
        }
        onGetLink={isBackendEnabled ? handleGetLink : undefined}
        message={
          isUpdating
            ? 'Saving design...'
            : message
        }
        shareUrl={shareUrl}
        showShareLink={showShareLink}
        onCopyLink={handleCopyLink}
      />
    </div>
  )
}
