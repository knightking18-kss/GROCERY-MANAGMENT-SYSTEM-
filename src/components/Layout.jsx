import { useState } from 'react'
import { NavLink, Link, Outlet, useLocation } from 'react-router-dom'
import { useStore } from '../context/StoreContext'

const NAV = [
  { to: '/', label: 'Dashboard', icon: '▦', end: true },
  { to: '/customers', label: 'Customers', icon: '👥' },
  { to: '/products', label: 'Inventory', icon: '📦' },
  { to: '/billing', label: 'New Bill', icon: '🧾' },
  { to: '/bills', label: 'Bills', icon: '📄' },
  { to: '/reports', label: 'Reports', icon: '📊' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
]

export default function Layout() {
  const { settings, setTheme, lowStockProducts, customers, bills } = useStore()
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const dark = settings.theme === 'dark'

  const pageTitle = (() => {
    const item = NAV.find((n) => (n.end ? location.pathname === '/' : location.pathname.startsWith(n.to)))
    if (location.pathname.startsWith('/customers')) return 'Customers'
    if (location.pathname.startsWith('/products')) return 'Inventory'
    if (location.pathname.startsWith('/billing')) return 'Billing'
    if (location.pathname.startsWith('/bills')) return 'Bills'
    return item ? item.label : 'Dashboard'
  })()

  return (
    <div className={`app-shell ${mobileOpen ? 'nav-open' : ''}`}>
      <aside className="sidebar no-print">
        <div className="brand">
          <div className="brand-mark">🛒</div>
          <div className="brand-text">
            <div className="brand-name">{settings.shopName}</div>
            <div className="brand-sub">Grocery Management</div>
          </div>
        </div>

        <nav className="nav">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setMobileOpen(false)}
            >
              <span className="nav-icon">{n.icon}</span>
              <span className="nav-label">{n.label}</span>
              {n.to === '/customers' && customers.length > 0 && <span className="nav-badge">{customers.length}</span>}
              {n.to === '/products' && lowStockProducts.length > 0 && (
                <span className="nav-badge warn">{lowStockProducts.length}</span>
              )}
              {n.to === '/bills' && bills.length > 0 && <span className="nav-badge">{bills.length}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <Link to="/billing" className="btn btn-primary btn-block" onClick={() => setMobileOpen(false)}>
            + New Bill
          </Link>
        </div>
      </aside>

      <div className="sidebar-overlay no-print" onClick={() => setMobileOpen(false)} />

      <div className="main">
        <header className="topbar no-print">
          <button className="icon-btn menu-btn" onClick={() => setMobileOpen((o) => !o)} aria-label="Toggle menu">
            ☰
          </button>
          <div className="topbar-title">{pageTitle}</div>
          <div className="topbar-actions">
            <button
              className="icon-btn"
              onClick={() => setTheme(dark ? 'light' : 'dark')}
              aria-label="Toggle dark mode"
              title="Toggle dark mode"
            >
              {dark ? '☀️' : '🌙'}
            </button>
            <Link to="/billing" className="btn btn-primary btn-sm">+ New Bill</Link>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>

        <footer className="app-footer no-print">
          <span>{settings.shopName}</span>
          <span className="muted">Offline-first · data stays in your browser</span>
        </footer>
      </div>
    </div>
  )
}
