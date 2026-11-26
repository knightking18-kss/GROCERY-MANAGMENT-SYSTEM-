import { useMemo, useState } from 'react'
import { useStore } from '../context/StoreContext'
import PageHeader from '../components/PageHeader'
import BarChart from '../components/BarChart'
import StatCard from '../components/StatCard'
import { money, num, shortDay, lastNDays, isoDate } from '../utils/format'
import { downloadCsv } from '../utils/csv'

const RANGES = [
  { key: '7', label: 'Last 7 days' },
  { key: '14', label: 'Last 14 days' },
  { key: '30', label: 'Last 30 days' },
  { key: '90', label: 'Last 90 days' },
  { key: 'all', label: 'All time' },
]

export default function Reports() {
  const { bills, settings } = useStore()
  const sym = settings.currencySymbol
  const [range, setRange] = useState('30')

  const filtered = useMemo(() => {
    if (range === 'all') return bills
    const days = Number(range)
    const cutoff = lastNDays(days)[0]
    return bills.filter((b) => (b.date || '') >= cutoff)
  }, [bills, range])

  const summary = useMemo(() => {
    const total = filtered.reduce((s, b) => s + num(b.total), 0)
    const tax = filtered.reduce((s, b) => s + num(b.taxAmount), 0)
    const discount = filtered.reduce((s, b) => s + num(b.discountAmount), 0)
    const paid = filtered.reduce((s, b) => s + num(b.amountPaid), 0)
    const balance = filtered.reduce((s, b) => s + num(b.balance), 0)
    const count = filtered.length
    return { total, tax, discount, paid, balance, count, avg: count ? total / count : 0 }
  }, [filtered])

  const series = useMemo(() => {
    const days = range === 'all'
      ? [...new Set(bills.map((b) => b.date))].sort()
      : lastNDays(Number(range))
    // for long ranges, bucket by week
    let keys = days
    if (days.length > 40) {
      const weeks = new Map()
      for (const d of days) {
        const dt = new Date(d + 'T00:00:00')
        const weekStart = new Date(dt)
        weekStart.setDate(dt.getDate() - dt.getDay())
        weeks.set(isoDate(weekStart), true)
      }
      keys = [...weeks.keys()].sort()
    }
    const totals = new Map(keys.map((k) => [k, 0]))
    for (const b of filtered) {
      let key = b.date
      if (days.length > 40) {
        const dt = new Date((b.date || '') + 'T00:00:00')
        if (Number.isNaN(dt.getTime())) continue
        const ws = new Date(dt); ws.setDate(dt.getDate() - dt.getDay())
        key = isoDate(ws)
      }
      if (totals.has(key)) totals.set(key, totals.get(key) + num(b.total))
    }
    return keys.map((k) => ({ label: shortDay(k), value: Math.round((totals.get(k) || 0) * 100) / 100 }))
  }, [bills, filtered, range])

  const topProducts = useMemo(() => {
    const map = new Map()
    for (const b of filtered) for (const it of b.items || []) {
      const cur = map.get(it.name) || { name: it.name, qty: 0, revenue: 0 }
      cur.qty += num(it.qty); cur.revenue += num(it.qty) * num(it.price); map.set(it.name, cur)
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue)
  }, [filtered])

  const topCustomers = useMemo(() => {
    const map = new Map()
    for (const b of filtered) {
      const cur = map.get(b.customerName) || { name: b.customerName, count: 0, revenue: 0 }
      cur.count += 1; cur.revenue += num(b.total); map.set(b.customerName, cur)
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue)
  }, [filtered])

  const byPayment = useMemo(() => {
    const map = new Map()
    for (const b of filtered) map.set(b.paymentMethod || 'Other', (map.get(b.paymentMethod || 'Other') || 0) + num(b.total))
    return [...map.entries()].map(([label, value]) => ({ label, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value)
  }, [filtered])

  const exportSummary = () => {
    const headers = ['Metric', 'Value']
    const rows = [
      ['Range', RANGES.find((r) => r.key === range)?.label || range],
      ['Bills', summary.count], ['Total sales', summary.total.toFixed(2)], ['Average bill', summary.avg.toFixed(2)],
      ['Tax collected', summary.tax.toFixed(2)], ['Discount given', summary.discount.toFixed(2)],
      ['Amount paid', summary.paid.toFixed(2)], ['Outstanding', summary.balance.toFixed(2)],
    ]
    downloadCsv(`sales-report-${new Date().toISOString().slice(0, 10)}`, headers, rows)
  }

  return (
    <div className="page">
      <PageHeader
        title="Reports"
        subtitle="Sales insights, top products & customers"
        icon="📊"
        actions={
          <>
            <select value={range} onChange={(e) => setRange(e.target.value)} aria-label="Date range">
              {RANGES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
            </select>
            <button className="btn btn-ghost" onClick={exportSummary}>⬇ Export</button>
          </>
        }
      />

      <div className="stat-grid">
        <StatCard icon="💰" label="Total sales" value={money(summary.total, sym)} sub={`${summary.count} bills`} tone="teal" />
        <StatCard icon="🧾" label="Avg. bill" value={money(summary.avg, sym)} tone="violet" />
        <StatCard icon="🧮" label="Tax collected" value={money(summary.tax, sym)} tone="blue" />
        <StatCard icon="🏷️" label="Discounts given" value={money(summary.discount, sym)} tone="amber" />
        <StatCard icon="✅" label="Collected" value={money(summary.paid, sym)} tone="green" />
        <StatCard icon="⏳" label="Outstanding" value={money(summary.balance, sym)} tone="rose" />
      </div>

      <div className="card">
        <div className="card-head"><h3>Sales over time</h3></div>
        <BarChart data={series} height={220} valueFormat={(v) => (v ? money(v, sym).replace(/\.00$/, '') : '')} />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head"><h3>Top products</h3><span className="muted small">by revenue</span></div>
          {topProducts.length === 0 ? <p className="muted">No sales in range.</p> : (
            <div className="table-wrap">
              <table className="table compact">
                <thead><tr><th>Product</th><th className="ta-r">Qty</th><th className="ta-r">Revenue</th></tr></thead>
                <tbody>{topProducts.slice(0, 10).map((p) => (
                  <tr key={p.name}><td>{p.name}</td><td className="ta-r muted">{Math.round(p.qty * 100) / 100}</td><td className="ta-r strong">{money(p.revenue, sym)}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-head"><h3>Top customers</h3><span className="muted small">by spend</span></div>
          {topCustomers.length === 0 ? <p className="muted">No sales in range.</p> : (
            <div className="table-wrap">
              <table className="table compact">
                <thead><tr><th>Customer</th><th className="ta-r">Bills</th><th className="ta-r">Spent</th></tr></thead>
                <tbody>{topCustomers.slice(0, 10).map((c) => (
                  <tr key={c.name}><td>{c.name}</td><td className="ta-r muted">{c.count}</td><td className="ta-r strong">{money(c.revenue, sym)}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>Payment methods</h3></div>
        <BarChart data={byPayment} height={180} color="var(--accent)" valueFormat={(v) => (v ? money(v, sym).replace(/\.00$/, '') : '')} />
      </div>
    </div>
  )
}
