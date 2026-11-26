import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { useToast } from '../context/ToastContext'
import PageHeader from '../components/PageHeader'
import SearchInput from '../components/SearchInput'
import EmptyState from '../components/EmptyState'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import CustomerForm from '../components/CustomerForm'
import { money, formatDate, num, initials } from '../utils/format'
import { downloadCsv } from '../utils/csv'

const PAGE_SIZE = 10

export default function Customers() {
  const { customers, bills, settings, addCustomer, updateCustomer, deleteCustomer, customerStats } = useStore()
  const toast = useToast()
  const navigate = useNavigate()
  const sym = settings.currencySymbol

  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('name')
  const [page, setPage] = useState(1)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const withStats = customers.map((c) => ({ ...c, stats: customerStats(c.id) }))
    const filtered = withStats.filter((c) => {
      if (!q) return true
      return [c.name, c.phone, c.email, c.city, c.state, c.gstin, c.address]
        .filter(Boolean)
        .some((f) => String(f).toLowerCase().includes(q))
    })
    const sorted = filtered.sort((a, b) => {
      switch (sort) {
        case 'name': return a.name.localeCompare(b.name)
        case 'recent': return (b.createdAt || '').localeCompare(a.createdAt || '')
        case 'spent': return b.stats.totalSpent - a.stats.totalSpent
        case 'bills': return b.stats.billCount - a.stats.billCount
        case 'balance': return b.stats.balance - a.stats.balance
        default: return 0
      }
    })
    return sorted
  }, [customers, search, sort, customerStats, bills])

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageRows = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const handleAdd = (data) => {
    addCustomer(data)
    toast.success(`Customer "${data.name}" added`)
    setFormOpen(false)
  }

  const handleEdit = (data) => {
    updateCustomer(editing.id, data)
    toast.success('Customer updated')
    setEditing(null)
  }

  const handleDelete = (customer) => {
    const stats = customerStats(customer.id)
    deleteCustomer(customer.id)
    toast.success(`Customer "${customer.name}" removed` + (stats.billCount ? ` (${stats.billCount} past bills kept)` : ''))
    setConfirmDelete(null)
  }

  const exportCsv = () => {
    const headers = ['Name', 'Phone', 'Email', 'Address', 'City', 'State', 'Pincode', 'GSTIN', 'Notes', 'Bills', 'Total Spent', 'Outstanding', 'Last Visit', 'Added']
    const data = rows.map((c) => [
      c.name, c.phone, c.email, c.address, c.city, c.state, c.pincode, c.gstin, c.notes,
      c.stats.billCount, c.stats.totalSpent.toFixed(2), c.stats.balance.toFixed(2), c.stats.lastVisit, formatDate(c.createdAt),
    ])
    downloadCsv(`customers-${new Date().toISOString().slice(0, 10)}`, headers, data)
    toast.success(`Exported ${rows.length} customer${rows.length === 1 ? '' : 's'}`)
  }

  return (
    <div className="page">
      <PageHeader
        title="Customers"
        subtitle={`${customers.length} customer${customers.length === 1 ? '' : 's'} · manage contacts & history`}
        icon="👥"
        actions={
          <>
            <button className="btn btn-ghost" onClick={exportCsv} disabled={rows.length === 0}>⬇ Export CSV</button>
            <button className="btn btn-primary" onClick={() => setFormOpen(true)}>+ Add customer</button>
          </>
        }
      />

      <div className="toolbar">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Search name, phone, email, city…" className="grow" />
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort customers">
          <option value="name">Sort: Name</option>
          <option value="recent">Sort: Recently added</option>
          <option value="spent">Sort: Total spent</option>
          <option value="bills">Sort: Most bills</option>
          <option value="balance">Sort: Outstanding dues</option>
        </select>
      </div>

      {customers.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="👥"
            title="No customers yet"
            message="Add your first customer to start tracking their purchases and billing history."
            action={<button className="btn btn-primary" onClick={() => setFormOpen(true)}>+ Add customer</button>}
          />
        </div>
      ) : rows.length === 0 ? (
        <div className="card"><EmptyState icon="🔍" title="No matches" message={`Nothing found for "${search}".`} /></div>
      ) : (
        <div className="card table-card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Contact</th>
                  <th>Location</th>
                  <th className="ta-r">Bills</th>
                  <th className="ta-r">Total spent</th>
                  <th className="ta-r">Dues</th>
                  <th>Last visit</th>
                  <th className="ta-r">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="cell-customer">
                        <span className="avatar">{initials(c.name)}</span>
                        <div>
                          <Link to={`/customers/${c.id}`} className="strong link">{c.name}</Link>
                          {c.gstin && <div className="muted small">GSTIN {c.gstin}</div>}
                        </div>
                      </div>
                    </td>
                    <td>
                      {c.phone && <div>{c.phone}</div>}
                      {c.email && <div className="muted small">{c.email}</div>}
                      {!c.phone && !c.email && <span className="muted">—</span>}
                    </td>
                    <td className="muted">{[c.city, c.state].filter(Boolean).join(', ') || '—'}</td>
                    <td className="ta-r">{c.stats.billCount}</td>
                    <td className="ta-r strong">{money(c.stats.totalSpent, sym)}</td>
                    <td className="ta-r">{c.stats.balance > 0 ? <span className="badge badge-rose">{money(c.stats.balance, sym)}</span> : <span className="muted">—</span>}</td>
                    <td className="muted">{c.stats.lastVisit ? formatDate(c.stats.lastVisit) : '—'}</td>
                    <td className="ta-r">
                      <div className="row-actions">
                        <button className="btn btn-sm btn-ghost" title="New bill" onClick={() => navigate(`/billing?customer=${c.id}`)}>🧾</button>
                        <button className="btn btn-sm btn-ghost" title="Edit" onClick={() => setEditing(c)}>✏️</button>
                        <button className="btn btn-sm btn-ghost danger" title="Delete" onClick={() => setConfirmDelete(c)}>🗑️</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button className="btn btn-sm btn-ghost" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>← Prev</button>
              <span className="muted">Page {currentPage} of {totalPages} · {rows.length} results</span>
              <button className="btn btn-sm btn-ghost" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>Next →</button>
            </div>
          )}
        </div>
      )}

      {formOpen && (
        <Modal title="Add customer" onClose={() => setFormOpen(false)} size="lg">
          <CustomerForm existing={customers} onSubmit={handleAdd} onCancel={() => setFormOpen(false)} />
        </Modal>
      )}

      {editing && (
        <Modal title="Edit customer" onClose={() => setEditing(null)} size="lg">
          <CustomerForm initial={editing} existing={customers} onSubmit={handleEdit} onCancel={() => setEditing(null)} />
        </Modal>
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Remove customer?"
          message={`"${confirmDelete.name}" will be removed from your customer list. Past bills are kept with their saved details.`}
          onConfirm={() => handleDelete(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      )}
    </div>
  )
}
