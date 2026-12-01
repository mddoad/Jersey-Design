
import { Link, useParams } from 'react-router-dom'

const garments = [
  { id: 'tshirt', name: 'T-Shirt' },
  { id: 'polo', name: 'Polo Shirt' },
  { id: 'hoodie', name: 'Hoodie' },
  { id: 'sweatshirt', name: 'Sweatshirt' },
]

export default function SelectGarment() {
  const { audience = 'men' } = useParams()

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-gradient-to-b from-white to-slate-200 p-6 text-center">
      <h1 className="text-3xl font-bold">
        Choose Your {audience === 'men' ? "Men's" : "Women's"} Clothing
      </h1>

      <div className="grid w-full max-w-xl grid-cols-2 gap-4">
        {garments.map((garment) => (
          <Link
            key={garment.id}
            to={`/clothing/${audience}/${garment.id}/color`}
            className="rounded-lg bg-[#7a1f2b] px-5 py-7 font-semibold text-white"
          >
            {garment.name}
          </Link>
        ))}
      </div>

      <Link to="/clothing" className="text-sm text-slate-600 underline">
        Back
      </Link>
    </main>
  )
}
