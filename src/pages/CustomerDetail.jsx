import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { useToast } from '../context/ToastContext'
import PageHeader from '../components/PageHeader'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import CustomerForm from '../components/CustomerForm'
import EmptyState from '../components/EmptyState'
import { StatusBadge } from './Dashboard'
import { money, formatDate, num, initials } from '../utils/format'

export default function CustomerDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { customers, bills, settings, updateCustomer, deleteCustomer, customerStats } = useStore()
  const sym = settings.currencySymbol

  const customer = customers.find((c) => c.id === id)
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (!customer) {
    return (
      <div className="page">
        <EmptyState icon="🔍" title="Customer not found" message="This customer may have been removed." action={<Link to="/customers" className="btn btn-primary">Back to customers</Link>} />
      </div>
    )
  }

  const stats = customerStats(customer.id)
  const customerBills = [...bills].filter((b) => b.customerId === customer.id).sort((a, b) => (b.date || '').localeCompare(a.date || ''))

  const handleEdit = (data) => {
    updateCustomer(customer.id, data)
    toast.success('Customer updated')
    setEditing(false)
  }

  const handleDelete = () => {
    deleteCustomer(customer.id)
    toast.success(`Customer "${customer.name}" removed`)
    navigate('/customers')
  }

  return (
    <div className="page">
      <PageHeader
        title={customer.name}
        subtitle={customer.gstin ? `GSTIN ${customer.gstin}` : 'Customer profile'}
        icon={initials(customer.name)}
        actions={
          <>
            <Link to="/customers" className="btn btn-ghost">← Back</Link>
            <button className="btn btn-ghost" onClick={() => setEditing(true)}>✏️ Edit</button>
            <button className="btn btn-ghost danger" onClick={() => setConfirmDelete(true)}>🗑️ Delete</button>
            <Link to={`/billing?customer=${customer.id}`} className="btn btn-primary">+ New bill</Link>
          </>
        }
      />

      <div className="stat-grid">
        <div className="stat-card tone-blue"><div className="stat-icon">🧾</div><div className="stat-body"><div className="stat-value">{stats.billCount}</div><div className="stat-label">Total bills</div></div></div>
        <div className="stat-card tone-teal"><div className="stat-icon">💰</div><div className="stat-body"><div className="stat-value">{money(stats.totalSpent, sym)}</div><div className="stat-label">Total spent</div></div></div>
        <div className="stat-card tone-green"><div className="stat-icon">✅</div><div className="stat-body"><div className="stat-value">{money(stats.totalPaid, sym)}</div><div className="stat-label">Total paid</div></div></div>
        <div className="stat-card tone-rose"><div className="stat-icon">⏳</div><div className="stat-body"><div className="stat-value">{money(stats.balance, sym)}</div><div className="stat-label">Outstanding</div></div></div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head"><h3>Contact details</h3></div>
          <dl className="detail-list">
            <div><dt>Phone</dt><dd>{customer.phone || '—'}</dd></div>
            <div><dt>Email</dt><dd>{customer.email || '—'}</dd></div>
            <div><dt>Address</dt><dd>{customer.address || '—'}</dd></div>
            <div><dt>City</dt><dd>{customer.city || '—'}</dd></div>
            <div><dt>State</dt><dd>{customer.state || '—'}</dd></div>
            <div><dt>Pincode</dt><dd>{customer.pincode || '—'}</dd></div>
            <div><dt>GSTIN</dt><dd>{customer.gstin || '—'}</dd></div>
            <div><dt>Notes</dt><dd>{customer.notes || '—'}</dd></div>
            <div><dt>Customer since</dt><dd>{formatDate(customer.createdAt)}</dd></div>
            <div><dt>Last visit</dt><dd>{stats.lastVisit ? formatDate(stats.lastVisit) : '—'}</dd></div>
          </dl>
        </div>

        <div className="card">
          <div className="card-head"><h3>Billing history</h3></div>
          {customerBills.length === 0 ? (
            <EmptyState icon="🧾" title="No bills yet" message="Bills created for this customer will appear here." />
          ) : (
            <div className="table-wrap">
              <table className="table compact">
                <thead><tr><th>Invoice</th><th>Date</th><th className="ta-r">Total</th><th className="ta-r">Balance</th><th>Status</th></tr></thead>
                <tbody>
                  {customerBills.map((b) => (
                    <tr key={b.id}>
                      <td><Link to={`/bills/${b.id}`} className="link">{b.invoiceNo}</Link></td>
                      <td className="muted">{formatDate(b.date)}</td>
                      <td className="ta-r strong">{money(b.total, sym)}</td>
                      <td className="ta-r">{num(b.balance) > 0 ? money(b.balance, sym) : '—'}</td>
                      <td><StatusBadge status={b.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {editing && (
        <Modal title="Edit customer" onClose={() => setEditing(false)} size="lg">
          <CustomerForm initial={customer} existing={customers} onSubmit={handleEdit} onCancel={() => setEditing(false)} />
        </Modal>
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Remove customer?"
          message={`"${customer.name}" will be removed. ${stats.billCount} past bill(s) are kept with saved details.`}
          onConfirm={handleDelete}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </div>
  )
}
