import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import PageHeader from '../components/PageHeader'
import StatCard from '../components/StatCard'
import BarChart from '../components/BarChart'
import { money, num, formatDate, shortDay, todayISO, lastNDays } from '../utils/format'

export default function Dashboard() {
  const { settings, customers, products, bills, lowStockProducts } = useStore()
  const navigate = useNavigate()
  const sym = settings.currencySymbol
  const today = todayISO()

  const stats = useMemo(() => {
    const totalSales = bills.reduce((s, b) => s + num(b.total), 0)
    const todaySales = bills.filter((b) => b.date === today).reduce((s, b) => s + num(b.total), 0)
    const todayBills = bills.filter((b) => b.date === today).length
    const outstanding = bills.reduce((s, b) => s + num(b.balance), 0)
    const avgBill = bills.length ? totalSales / bills.length : 0
    return { totalSales, todaySales, todayBills, outstanding, avgBill }
  }, [bills, today])

  // last 14 days sales for chart
  const salesSeries = useMemo(() => {
    const days = lastNDays(14)
    const totals = new Map(days.map((d) => [d, 0]))
    for (const b of bills) {
      if (totals.has(b.date)) totals.set(b.date, totals.get(b.date) + num(b.total))
    }
    return days.map((d) => ({
      label: shortDay(d),
      value: Math.round((totals.get(d) || 0) * 100) / 100,
    }))
  }, [bills])

  const topProducts = useMemo(() => {
    const map = new Map()
    for (const b of bills) {
      for (const it of b.items || []) {
        const cur = map.get(it.name) || { name: it.name, qty: 0, revenue: 0 }
        cur.qty += num(it.qty)
        cur.revenue += num(it.qty) * num(it.price)
        map.set(it.name, cur)
      }
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5)
  }, [bills])

  const recentBills = useMemo(
    () => [...bills].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 6),
    [bills],
  )

  return (
    <div className="page">
      <PageHeader
        title={`Welcome back`}
        subtitle={`${settings.shopName} · ${formatDate(today)}`}
        icon="🏠"
        actions={
          <Link to="/billing" className="btn btn-primary">+ New Bill</Link>
        }
      />

      <div className="stat-grid">
        <StatCard icon="💰" label="Total sales" value={money(stats.totalSales, sym)} sub={`${bills.length} bills`} tone="teal" />
        <StatCard icon="📈" label="Today's sales" value={money(stats.todaySales, sym)} sub={`${stats.todayBills} bills today`} tone="green" />
        <StatCard icon="👥" label="Customers" value={customers.length} sub="active records" tone="blue" onClick={() => navigate('/customers')} />
        <StatCard icon="📦" label="Products" value={products.length} sub={`${lowStockProducts.length} low on stock`} tone="amber" onClick={() => navigate('/products')} />
        <StatCard icon="⏳" label="Outstanding dues" value={money(stats.outstanding, sym)} sub="unpaid balances" tone="rose" />
        <StatCard icon="🧾" label="Avg. bill value" value={money(stats.avgBill, sym)} sub="per invoice" tone="violet" />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head">
            <h3>Sales · last 14 days</h3>
            <span className="muted">{sym}</span>
          </div>
          <BarChart data={salesSeries} height={190} valueFormat={(v) => (v ? money(v, sym).replace(/\.00$/, '') : '')} />
        </div>

        <div className="card">
          <div className="card-head">
            <h3>Top products</h3>
            <Link to="/reports" className="link">Reports →</Link>
          </div>
          {topProducts.length === 0 ? (
            <p className="muted">No sales yet.</p>
          ) : (
            <ul className="rank-list">
              {topProducts.map((p, i) => (
                <li key={p.name}>
                  <span className="rank-num">{i + 1}</span>
                  <span className="rank-name">{p.name}</span>
                  <span className="rank-meta muted">{p.qty} sold</span>
                  <span className="rank-value">{money(p.revenue, sym)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head">
            <h3>Recent bills</h3>
            <Link to="/bills" className="link">View all →</Link>
          </div>
          {recentBills.length === 0 ? (
            <p className="muted">No bills yet. <Link to="/billing" className="link">Create your first bill</Link></p>
          ) : (
            <table className="table compact">
              <thead>
                <tr><th>Invoice</th><th>Customer</th><th>Date</th><th className="ta-r">Total</th><th>Status</th></tr>
              </thead>
              <tbody>
                {recentBills.map((b) => (
                  <tr key={b.id}>
                    <td><Link to={`/bills/${b.id}`} className="link">{b.invoiceNo}</Link></td>
                    <td>{b.customerName}</td>
                    <td className="muted">{formatDate(b.date)}</td>
                    <td className="ta-r strong">{money(b.total, sym)}</td>
                    <td><StatusBadge status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <h3>⚠️ Low stock</h3>
            <Link to="/products" className="link">Inventory →</Link>
          </div>
          {lowStockProducts.length === 0 ? (
            <p className="muted">All products are well stocked. 🎉</p>
          ) : (
            <ul className="rank-list">
              {lowStockProducts.slice(0, 6).map((p) => (
                <li key={p.id}>
                  <span className="rank-name">{p.name}</span>
                  <span className="rank-meta muted">threshold {p.lowStock ?? settings.lowStockThreshold}</span>
                  <span className={`badge ${num(p.stock) <= 0 ? 'badge-rose' : 'badge-amber'}`}>
                    {p.stock} {p.unit} left
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

export function StatusBadge({ status }) {
  const map = {
    paid: ['badge-green', 'Paid'],
    partial: ['badge-amber', 'Partial'],
    unpaid: ['badge-rose', 'Unpaid'],
  }
  const [cls, label] = map[status] || ['badge-gray', status]
  return <span className={`badge ${cls}`}>{label}</span>
}
