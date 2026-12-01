
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import Landing from '../pages/Landing'
import SelectSport from '../pages/SelectSport'
import SelectCut from '../pages/SelectCut'
import SelectColor from '../pages/SelectColor'
import Editor from '../pages/Editor'
import SharedDesign from '../pages/SharedDesign'
import CartPage from '../features/cart/CartPage'
import CheckoutPage from '../pages/CheckoutPage'
import OrderSuccess from '../pages/OrderSuccess'

// New clothing selection pages
import SelectAudience from '../pages/SelectAudience'
import SelectGarment from '../pages/SelectGarment'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Landing />} />

        {/* New Clothing Designer routes */}
        <Route path="/clothing" element={<SelectAudience />} />
        <Route path="/clothing/:audience" element={<SelectGarment />} />
        <Route
          path="/clothing/:audience/:garment/color"
          element={<SelectColor />}
        />
        <Route
          path="/clothing/:audience/:garment/color/:color"
          element={<Editor />}
        />

        {/* Existing routes - preserved */}
        <Route path="/sport" element={<SelectSport />} />
        <Route path="/sport/:sport/cut" element={<SelectCut />} />
        <Route path="/sport/:sport/cut/:cut/color" element={<SelectColor />} />
        <Route path="/sport/:sport/cut/:cut/color/:color" element={<Editor />} />

        {/* Existing design, cart and checkout routes - preserved */}
        <Route path="/d/:code" element={<SharedDesign />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/order-success" element={<OrderSuccess />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  )
}
