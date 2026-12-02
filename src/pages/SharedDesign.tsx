
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  loadDesign,
  loadDesignVersions,
  type DesignVersion,
} from '../features/saved-designs/designApi'
import { useDesignStore } from '../store/designStore'

export default function SharedDesign() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const update = useDesignStore((s) => s.update)

  const [error, setError] = useState('')
  const [versions, setVersions] = useState<DesignVersion[]>([])

  useEffect(() => {
    let cancelled = false

    async function openSharedDesign() {
      try {
        const [design, history] = await Promise.all([
          loadDesign(code),
          loadDesignVersions(code),
        ])

        if (cancelled) return

        if (!design) {
          setError('Design not found.')
          return
        }

        update(design)
        setVersions(history)

        // Preserve the shared design code while opening the editor.
        navigate(
          design.audience && design.garment
            ? `/clothing/${design.audience}/${design.garment}/color/shared?share=${encodeURIComponent(code.toUpperCase())}`
            : `/sport/${design.sport}/cut/${design.cut}/color/shared?share=${encodeURIComponent(code.toUpperCase())}`,
          { replace: true },
        )
      } catch (err) {
        console.error('Shared design loading error:', err)

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not load this design.',
          )
        }
      }
    }

    openSharedDesign()

    return () => {
      cancelled = true
    }
  }, [code, navigate, update])

  return (
    <main className="flex min-h-screen items-center justify-center text-slate-600">
      {error || 'Loading shared design...'}
    </main>
  )
}
