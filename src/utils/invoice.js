import { round2, num } from './format'

// Compute invoice totals from line items + adjustments.
// Order: subtotal -> discount -> tax on discounted subtotal -> + shipping.
export function computeTotals({
  items = [],
  discountType = 'flat',
  discountValue = 0,
  taxRate = 0,
  shipping = 0,
}) {
  const subtotal = round2(
    items.reduce((sum, it) => sum + round2(num(it.qty) * num(it.price)), 0),
  )

  let discountAmount =
    discountType === 'percent'
      ? round2((subtotal * num(discountValue)) / 100)
      : round2(num(discountValue))

  if (discountAmount > subtotal) discountAmount = subtotal
  if (discountAmount < 0) discountAmount = 0

  const taxable = round2(subtotal - discountAmount)
  const taxAmount = round2((taxable * num(taxRate)) / 100)
  const ship = round2(num(shipping))
  const total = round2(taxable + taxAmount + ship)

  return { subtotal, discountAmount, taxAmount, total }
}

export function nextInvoiceNo(prefix, seq) {
  const p = (prefix && String(prefix).trim()) || 'INV'
  return `${p}-${String(Math.max(1, Math.floor(seq))).padStart(4, '0')}`
}

export function paymentStatus(total, amountPaid) {
  const t = round2(num(total))
  const paid = round2(num(amountPaid))
  const balance = round2(t - paid)
  if (balance <= 0.005) return { status: 'paid', balance: 0 }
  if (paid > 0) return { status: 'partial', balance }
  return { status: 'unpaid', balance }
}
