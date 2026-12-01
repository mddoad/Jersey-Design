
import { Link } from 'react-router-dom'

export default function SelectAudience() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-gradient-to-b from-white to-slate-200 p-6 text-center">
      <h1 className="text-3xl font-bold">Choose Your Collection</h1>

      <p className="text-slate-600">
        Select who you are designing clothing for.
      </p>

      <div className="grid w-full max-w-md grid-cols-2 gap-4">
        <Link
          to="/clothing/men"
          className="rounded-lg bg-[#7a1f2b] px-6 py-8 font-semibold text-white"
        >
          Men
        </Link>

        <Link
          to="/clothing/women"
          className="rounded-lg bg-[#7a1f2b] px-6 py-8 font-semibold text-white"
        >
          Women
        </Link>
      </div>
    </main>
  )
}
