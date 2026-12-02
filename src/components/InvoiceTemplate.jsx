import { Fragment } from 'react'
import { money, num, round2, formatDate, amountInWords } from '../utils/format'
import { lineTotal, itemGross, itemDiscount, accessoryTotal } from '../utils/invoice'

// Print-friendly invoice. Reused by BillDetail for on-screen + print.
export default function InvoiceTemplate({ bill, settings }) {
  const sym = settings.currencySymbol
  const taxLabel = num(bill.taxRate) ? `Tax (${num(bill.taxRate)}%)` : 'Tax'
  const discountLabel =
    num(bill.discountValue) > 0
      ? bill.discountType === 'percent'
        ? `Discount (${num(bill.discountValue)}%)`
        : 'Discount'
      : 'Discount'

  const status = bill.status === 'paid' ? 'PAID' : bill.status === 'partial' ? 'PARTIAL' : 'UNPAID'
  const statusClass = bill.status === 'paid' ? 'text-success' : bill.status === 'partial' ? 'text-warn' : 'text-danger'

  const showItemDiscount = num(bill.itemDiscountTotal) > 0
  const totalWords = amountInWords(num(bill.total))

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
          <span className={`invoice-status ${statusClass}`}>{status}</span>
          <div className="meta-row"><span>Invoice no.</span><strong>{bill.invoiceNo}</strong></div>
          <div className="meta-row"><span>Date</span><strong>{formatDate(bill.date)}</strong></div>
          {bill.dueDate && <div className="meta-row"><span>Due date</span><strong>{formatDate(bill.dueDate)}</strong></div>}
          <div className="meta-row"><span>Payment</span><strong>{bill.paymentMethod || '—'}</strong></div>
        </div>
      </header>

      <section className="invoice-parties">
        <div className="invoice-billto">
          <div className="muted small">BILLED TO</div>
          <strong>{bill.customerName}</strong>
          {bill.customerPhone && <div className="muted small">Phone: {bill.customerPhone}</div>}
          {bill.customerAddress && <div className="muted small">{bill.customerAddress}</div>}
          {bill.customerGstin && <div className="muted small">GSTIN: {bill.customerGstin}</div>}
        </div>
      </section>

      <table className="invoice-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Item</th>
            <th className="ta-r">Qty</th>
            <th>Unit</th>
            <th className="ta-r">Price</th>
            {showItemDiscount && <th className="ta-r">Discount</th>}
            <th className="ta-r">Amount</th>
          </tr>
        </thead>
        <tbody>
          {(bill.items || []).map((it, i) => {
            const gross = itemGross(it)
            const disc = itemDiscount(it)
            const accs = it.accessories || []
            const accTotal = accessoryTotal(it)
            const total = lineTotal(it)
            const baseAmount = accTotal > 0 || disc > 0 ? round2(gross - disc) : total
            return (
              <Fragment key={it.id || i}>
                <tr>
                  <td>{i + 1}</td>
                  <td><div>{it.name}</div></td>
                  <td className="ta-r">{num(it.qty)}</td>
                  <td className="muted">{it.unit}</td>
                  <td className="ta-r">{money(it.price, sym)}</td>
                  {showItemDiscount && <td className="ta-r">{disc > 0 ? `− ${money(disc, sym)}` : '—'}</td>}
                  <td className="ta-r strong">{money(baseAmount, sym)}</td>
                </tr>
                {accs.map((a, ai) => (
                  <tr key={`${it.id || i}-acc-${a.id || ai}`} className="invoice-acc-row">
                    <td />
                    <td className="invoice-acc-name">↳ 🎁 {a.name}{num(a.qty) > 1 ? ` × ${num(a.qty)}` : ''}</td>
                    <td className="ta-r muted">{num(a.qty)}</td>
                    <td className="muted">{a.unit}</td>
                    <td className="ta-r muted">{money(a.price, sym)}</td>
                    {showItemDiscount && <td />}
                    <td className="ta-r">{money(round2(num(a.qty) * num(a.price)), sym)}</td>
                  </tr>
                ))}
              </Fragment>
            )
          })}
        </tbody>
      </table>

      <div className="invoice-summary">
        <div className="summary-row"><span>Subtotal</span><span>{money(bill.subtotal, sym)}</span></div>
        {showItemDiscount && <div className="summary-row"><span>Item discounts</span><span>− {money(bill.itemDiscountTotal, sym)}</span></div>}
        {num(bill.discountAmount) > 0 && <div className="summary-row"><span>{discountLabel}</span><span>− {money(bill.discountAmount, sym)}</span></div>}
        {num(bill.taxAmount) > 0 && <div className="summary-row"><span>{taxLabel}</span><span>+ {money(bill.taxAmount, sym)}</span></div>}
        {num(bill.shipping) > 0 && <div className="summary-row"><span>Shipping</span><span>+ {money(bill.shipping, sym)}</span></div>}
        {num(bill.roundOffAmount) !== 0 && <div className="summary-row"><span>Round off</span><span>{num(bill.roundOffAmount) >= 0 ? '+' : '−'} {money(Math.abs(num(bill.roundOffAmount)), sym)}</span></div>}
        <div className="summary-row total"><span>Total</span><span>{money(bill.total, sym)}</span></div>
        <div className="summary-row"><span>Amount paid</span><span>− {money(bill.amountPaid, sym)}</span></div>
        <div className="summary-row grand"><span>Balance due</span><span>{money(bill.balance, sym)}</span></div>
      </div>

      <div className="invoice-words muted small">
        <strong>Amount in words:</strong> {totalWords}
      </div>

      {(bill.notes || bill.terms) && (
        <div className="invoice-bottom">
          {bill.notes && (
            <section className="invoice-notes">
              <div className="muted small">NOTES</div>
              <div>{bill.notes}</div>
            </section>
          )}
          {bill.terms && (
            <section className="invoice-notes">
              <div className="muted small">TERMS &amp; CONDITIONS</div>
              <div>{bill.terms}</div>
            </section>
          )}
        </div>
      )}

      <footer className="invoice-foot muted small">
        Thank you for shopping at {settings.shopName}! · This is a computer-generated invoice.
      </footer>
    </div>
  )
}
