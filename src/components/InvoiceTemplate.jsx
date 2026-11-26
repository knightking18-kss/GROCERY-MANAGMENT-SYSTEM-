import { money, num, formatDate } from '../utils/format'

// Print-friendly invoice. Reused by BillDetail for on-screen + print.
export default function InvoiceTemplate({ bill, settings }) {
  const sym = settings.currencySymbol
  const taxLabel = num(bill.taxRate) ? `Tax (${num(bill.taxRate)}%)` : 'Tax'

  return (
    <div className="invoice print-area">
      <header className="invoice-head">
        <div className="invoice-brand">
          <div className="invoice-logo">🛒</div>
          <div>
            <h2 className="invoice-shop">{settings.shopName}</h2>
            {settings.tagline && <div className="muted small">{settings.tagline}</div>}
            <div className="muted small">
              {[settings.address, [settings.city, settings.state].filter(Boolean).join(', '), settings.pincode].filter(Boolean).join(', ')}
            </div>
            {settings.phone && <div className="muted small">Phone: {settings.phone}</div>}
            {settings.email && <div className="muted small">Email: {settings.email}</div>}
            {settings.gstin && <div className="muted small">GSTIN: {settings.gstin}</div>}
          </div>
        </div>
        <div className="invoice-meta">
          <div className="invoice-title">INVOICE</div>
          <div className="meta-row"><span>Invoice no.</span><strong>{bill.invoiceNo}</strong></div>
          <div className="meta-row"><span>Date</span><strong>{formatDate(bill.date)}</strong></div>
          <div className="meta-row"><span>Payment</span><strong>{bill.paymentMethod || '—'}</strong></div>
          <div className="meta-row">
            <span>Status</span>
            <strong className={bill.status === 'paid' ? 'text-success' : 'text-danger'}>
              {bill.status === 'paid' ? 'PAID' : bill.status === 'partial' ? 'PARTIAL' : 'UNPAID'}
            </strong>
          </div>
        </div>
      </header>

      <section className="invoice-billto">
        <div className="muted small">BILLED TO</div>
        <strong>{bill.customerName}</strong>
        {bill.customerPhone && <div className="muted small">Phone: {bill.customerPhone}</div>}
        {bill.customerAddress && <div className="muted small">{bill.customerAddress}</div>}
      </section>

      <table className="invoice-table">
        <thead>
          <tr><th>#</th><th>Item</th><th className="ta-r">Qty</th><th>Unit</th><th className="ta-r">Price</th><th className="ta-r">Amount</th></tr>
        </thead>
        <tbody>
          {(bill.items || []).map((it, i) => (
            <tr key={it.id || i}>
              <td>{i + 1}</td>
              <td>{it.name}</td>
              <td className="ta-r">{it.qty}</td>
              <td className="muted">{it.unit}</td>
              <td className="ta-r">{money(it.price, sym)}</td>
              <td className="ta-r strong">{money(num(it.qty) * num(it.price), sym)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="invoice-summary">
        <div className="summary-row"><span>Subtotal</span><span>{money(bill.subtotal, sym)}</span></div>
        {num(bill.discountAmount) > 0 && <div className="summary-row"><span>Discount</span><span>− {money(bill.discountAmount, sym)}</span></div>}
        {num(bill.taxAmount) > 0 && <div className="summary-row"><span>{taxLabel}</span><span>+ {money(bill.taxAmount, sym)}</span></div>}
        {num(bill.shipping) > 0 && <div className="summary-row"><span>Shipping</span><span>+ {money(bill.shipping, sym)}</span></div>}
        <div className="summary-row total"><span>Total</span><span>{money(bill.total, sym)}</span></div>
        <div className="summary-row"><span>Amount paid</span><span>− {money(bill.amountPaid, sym)}</span></div>
        <div className="summary-row grand"><span>Balance due</span><span>{money(bill.balance, sym)}</span></div>
      </div>

      {bill.notes && (
        <section className="invoice-notes">
          <div className="muted small">NOTES</div>
          <div>{bill.notes}</div>
        </section>
      )}

      <footer className="invoice-foot muted small">
        Thank you for shopping at {settings.shopName}! · This is a computer-generated invoice.
      </footer>
    </div>
  )
}
