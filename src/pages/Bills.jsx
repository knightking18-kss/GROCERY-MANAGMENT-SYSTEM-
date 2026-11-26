import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { useToast } from '../context/ToastContext'
import PageHeader from '../components/PageHeader'
import SearchInput from '../components/SearchInput'
import EmptyState from '../components/EmptyState'
import ConfirmDialog from '../components/ConfirmDialog'
import { StatusBadge } from './Dashboard'
import { money, formatDate, num } from '../utils/format'
import { downloadCsv } from '../utils/csv'

export default function Bills() {
  const { bills, settings, deleteBill } = useStore()
  const toast = useToast()
  const navigate = useNavigate()
  const sym = settings.currencySymbol

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [payment, setPayment] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return [...bills]
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''))
      .filter((b) => {
        if (status !== 'all' && b.status !== status) return false
        if (payment !== 'all' && b.paymentMethod !== payment) return false
        if (from && (b.date || '') < from) return false
        if (to && (b.date || '') > to) return false
        if (!q) return true
        return [b.invoiceNo, b.customerName, b.customerPhone, b.paymentMethod].filter(Boolean).some((f) => String(f).toLowerCase().includes(q))
      })
  }, [bills, search, status, payment, from, to])

  const totals = useMemo(
    () => ({
      total: rows.reduce((s, b) => s + num(b.total), 0),
      paid: rows.reduce((s, b) => s + num(b.amountPaid), 0),
      balance: rows.reduce((s, b) => s + num(b.balance), 0),
    }),
    [rows],
  )

  const payments = useMemo(() => ['all', ...[...new Set(bills.map((b) => b.paymentMethod).filter(Boolean))].sort()], [bills])

  const exportCsv = () => {
    const headers = ['Invoice No', 'Date', 'Customer', 'Phone', 'Items', 'Subtotal', 'Discount', 'Tax', 'Shipping', 'Total', 'Paid', 'Balance', 'Status', 'Payment Method']
    const data = rows.map((b) => [
      b.invoiceNo, b.date, b.customerName, b.customerPhone, (b.items || []).length,
      num(b.subtotal).toFixed(2), num(b.discountAmount).toFixed(2), num(b.taxAmount).toFixed(2), num(b.shipping).toFixed(2),
      num(b.total).toFixed(2), num(b.amountPaid).toFixed(2), num(b.balance).toFixed(2), b.status, b.paymentMethod,
    ])
    downloadCsv(`bills-${new Date().toISOString().slice(0, 10)}`, headers, data)
    toast.success(`Exported ${rows.length} bill${rows.length === 1 ? '' : 's'}`)
  }

  const handleDelete = (b) => { deleteBill(b.id); toast.success(`Bill ${b.invoiceNo} deleted · stock restored`); setConfirmDelete(null) }

  return (
    <div className="page">
      <PageHeader
        title="Bills"
        subtitle={`${bills.length} invoice${bills.length === 1 ? '' : 's'} · sales history`}
        icon="📄"
        actions={
          <>
            <button className="btn btn-ghost" onClick={exportCsv} disabled={rows.length === 0}>⬇ Export CSV</button>
            <Link to="/billing" className="btn btn-primary">+ New Bill</Link>
          </>
        }
      />

      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search invoice, customer, phone…" className="grow" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="all">All statuses</option>
          <option value="paid">Paid</option>
          <option value="partial">Partial</option>
          <option value="unpaid">Unpaid</option>
        </select>
        <select value={payment} onChange={(e) => setPayment(e.target.value)} aria-label="Payment method">
          {payments.map((p) => <option key={p} value={p}>{p === 'all' ? 'All payments' : p}</option>)}
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" title="From date" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" title="To date" />
      </div>

      {bills.length === 0 ? (
        <div className="card"><EmptyState icon="🧾" title="No bills yet" message="Create your first bill to start tracking sales." action={<Link to="/billing" className="btn btn-primary">+ New Bill</Link>} /></div>
      ) : rows.length === 0 ? (
        <div className="card"><EmptyState icon="🔍" title="No matches" message="No bills match your filters." /></div>
      ) : (
        <div className="card table-card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Invoice</th><th>Date</th><th>Customer</th><th className="ta-r">Items</th>
                  <th className="ta-r">Total</th><th className="ta-r">Paid</th><th className="ta-r">Balance</th>
                  <th>Payment</th><th>Status</th><th className="ta-r">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={b.id}>
                    <td><Link to={`/bills/${b.id}`} className="link strong">{b.invoiceNo}</Link></td>
                    <td className="muted">{formatDate(b.date)}</td>
                    <td>{b.customerName}</td>
                    <td className="ta-r muted">{(b.items || []).length}</td>
                    <td className="ta-r strong">{money(b.total, sym)}</td>
                    <td className="ta-r muted">{money(b.amountPaid, sym)}</td>
                    <td className="ta-r">{num(b.balance) > 0 ? <span className="text-danger">{money(b.balance, sym)}</span> : '—'}</td>
                    <td className="muted">{b.paymentMethod}</td>
                    <td><StatusBadge status={b.status} /></td>
                    <td className="ta-r">
                      <div className="row-actions">
                        <button className="btn btn-sm btn-ghost" title="View" onClick={() => navigate(`/bills/${b.id}`)}>👁️</button>
                        <Link className="btn btn-sm btn-ghost" title="Edit" to={`/billing/${b.id}`}>✏️</Link>
                        <button className="btn btn-sm btn-ghost danger" title="Delete" onClick={() => setConfirmDelete(b)}>🗑️</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="tfoot-total">
                  <td colSpan={4} className="ta-r">Totals ({rows.length})</td>
                  <td className="ta-r">{money(totals.total, sym)}</td>
                  <td className="ta-r">{money(totals.paid, sym)}</td>
                  <td className="ta-r">{money(totals.balance, sym)}</td>
                  <td colSpan={3} />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Delete bill?"
          message={`Invoice ${confirmDelete.invoiceNo} for ${money(confirmDelete.total, sym)} will be removed and stock restored.`}
          onConfirm={() => handleDelete(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      )}
    </div>
  )
}
