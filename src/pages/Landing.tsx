
import { Link } from 'react-router-dom'
import { MIN_ORDER } from '../data/catalog'

const pageClass =
  'flex h-full flex-col items-center justify-center gap-6 ' +
  'bg-gradient-to-b from-white to-slate-200 p-6 text-center'

export default function Landing() {
  return (
    <main className={pageClass}>
      <h1 className="text-4xl font-bold tracking-tight">
        Clothing Designer
      </h1>

      <p className="max-w-md text-slate-600">
        Choose your collection and design your own clothing in 3D.
        Orders start from {MIN_ORDER} garments.
      </p>

      <div className="grid w-full max-w-md grid-cols-2 gap-4">
        <Link
          to="/clothing/men"
          className="rounded-lg bg-[#7a1f2b] px-6 py-5 font-semibold text-white"
        >
          Men
        </Link>

        <Link
          to="/clothing/women"
          className="rounded-lg bg-[#7a1f2b] px-6 py-5 font-semibold text-white"
        >
          Women
        </Link>
      </div>
    </main>
  )
}
