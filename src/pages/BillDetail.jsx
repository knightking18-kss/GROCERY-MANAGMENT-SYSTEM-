import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { useToast } from '../context/ToastContext'
import PageHeader from '../components/PageHeader'
import ConfirmDialog from '../components/ConfirmDialog'
import InvoiceTemplate from '../components/InvoiceTemplate'
import EmptyState from '../components/EmptyState'
import { money, formatDate, num } from '../utils/format'
import { downloadCsv } from '../utils/csv'

export default function BillDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { bills, settings, deleteBill } = useStore()
  const sym = settings.currencySymbol

  const bill = bills.find((b) => b.id === id)
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (!bill) {
    return (
      <div className="page">
        <EmptyState icon="🔍" title="Bill not found" message="This bill may have been deleted." action={<Link to="/bills" className="btn btn-primary">Back to bills</Link>} />
      </div>
    )
  }

  const print = () => window.print()

  const exportCsv = () => {
    const headers = ['#', 'Item', 'Qty', 'Unit', 'Price', 'Discount', 'Amount']
    const rows = []
    ;(bill.items || []).forEach((it, i) => {
      const gross = num(it.qty) * num(it.price)
      const disc = num(it.itemDiscount)
      rows.push([i + 1, it.name, it.qty, it.unit, num(it.price).toFixed(2), disc.toFixed(2), (gross - disc).toFixed(2)])
      for (const a of it.accessories || []) {
        rows.push(['', `  + accessory: ${a.name}`, a.qty, a.unit, num(a.price).toFixed(2), '', (num(a.qty) * num(a.price)).toFixed(2)])
      }
    })
    rows.push([], ['Subtotal', '', '', '', '', '', num(bill.subtotal).toFixed(2)])
    if (num(bill.itemDiscountTotal) > 0) rows.push(['Item discounts', '', '', '', '', '', (-num(bill.itemDiscountTotal)).toFixed(2)])
    rows.push(['Discount', '', '', '', '', '', (-num(bill.discountAmount)).toFixed(2)])
    rows.push(['Tax', '', '', '', '', '', num(bill.taxAmount).toFixed(2)])
    rows.push(['Shipping', '', '', '', '', '', num(bill.shipping).toFixed(2)])
    if (num(bill.roundOffAmount) !== 0) rows.push(['Round off', '', '', '', '', '', num(bill.roundOffAmount).toFixed(2)])
    rows.push(['Total', '', '', '', '', '', num(bill.total).toFixed(2)])
    rows.push(['Amount paid', '', '', '', '', '', num(bill.amountPaid).toFixed(2)])
    rows.push(['Balance due', '', '', '', '', '', num(bill.balance).toFixed(2)])
    downloadCsv(`invoice-${bill.invoiceNo}`, headers, rows)
    toast.success('Invoice exported')
  }

  const handleDelete = () => {
    deleteBill(bill.id)
    toast.success(`Bill ${bill.invoiceNo} deleted · stock restored`)
    navigate('/bills')
  }

  return (
    <div className="page">
      <PageHeader
        title={`Invoice ${bill.invoiceNo}`}
        subtitle={`${bill.customerName} · ${formatDate(bill.date)} · ${money(bill.total, sym)}`}
        icon="🧾"
        actions={
          <div className="no-print row-actions">
            <Link to="/bills" className="btn btn-ghost">← Back</Link>
            <button className="btn btn-ghost" onClick={exportCsv}>⬇ CSV</button>
            <button className="btn btn-ghost" onClick={print}>🖨️ Print</button>
            <Link to={`/billing/${bill.id}`} className="btn btn-ghost">✏️ Edit</Link>
            <button className="btn btn-ghost danger" onClick={() => setConfirmDelete(true)}>🗑️ Delete</button>
            <button className="btn btn-primary" onClick={print}>💾 Print / Save PDF</button>
          </div>
        }
      />

      <div className="card invoice-card">
        <InvoiceTemplate bill={bill} settings={settings} />
      </div>

      {confirmDelete && (
        <ConfirmDialog
          title="Delete bill?"
          message={`Invoice ${bill.invoiceNo} for ${money(bill.total, sym)} will be removed and its inventory stock restored.`}
          onConfirm={handleDelete}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </div>
  )
}
