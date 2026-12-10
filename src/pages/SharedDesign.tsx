
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { loadDesign } from '../features/saved-designs/designApi'

export default function SharedDesign() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function openSharedDesign() {
      try {
        const design = await loadDesign(code)

        if (cancelled) return

        if (!design) {
          setError('Design not found.')
          return
        }

        const share = encodeURIComponent(code.toUpperCase())

        // Open clothing designs directly in their correct editor.
        if (design.audience && design.garment) {
          navigate(
            `/clothing/${design.audience}/${design.garment}?share=${share}`,
            { replace: true },
          )
          return
        }

        // Preserve existing sports design sharing.
        if (design.sport && design.cut) {
          navigate(
            `/sport/${design.sport}/cut/${design.cut}/color/shared?share=${share}`,
            { replace: true },
          )
          return
        }

        setError('This shared design has invalid information.')
      } catch (err) {
        console.error('Shared design loading error:', err)

        if (!cancelled) {
          setError('Could not load this design.')
        }
      }
    }

    openSharedDesign()

    return () => {
      cancelled = true
    }
  }, [code, navigate])

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-600">
      {error || 'Loading design...'}
    </main>
  )
}
