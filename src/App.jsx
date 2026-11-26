import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Customers from './pages/Customers'
import CustomerDetail from './pages/CustomerDetail'
import Products from './pages/Products'
import Billing from './pages/Billing'
import Bills from './pages/Bills'
import BillDetail from './pages/BillDetail'
import Reports from './pages/Reports'
import Settings from './pages/Settings'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="customers" element={<Customers />} />
        <Route path="customers/:id" element={<CustomerDetail />} />
        <Route path="products" element={<Products />} />
        <Route path="billing" element={<Billing />} />
        <Route path="billing/:id" element={<Billing />} />
        <Route path="bills" element={<Bills />} />
        <Route path="bills/:id" element={<BillDetail />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

function NotFound() {
  return (
    <div className="empty-state">
      <div className="empty-icon">🧭</div>
      <h3>Page not found</h3>
      <p className="muted">The page you're looking for doesn't exist.</p>
      <a className="btn btn-primary" href="/">Go to dashboard</a>
    </div>
  )
}
