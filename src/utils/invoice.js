import { round2, num } from './format'

// ---- line-item helpers -------------------------------------------------

// Extra accessories attached to a bill item (sub-items sold together).
export function accessoryTotal(it) {
  return round2(
    (it.accessories || []).reduce(
      (sum, a) => sum + round2(num(a.qty) * num(a.price)),
      0,
    ),
  )
}

// Gross line amount before any item-level discount: qty * price.
export function itemGross(it) {
  return round2(num(it.qty) * num(it.price))
}

// Per-item discount (flat amount off this line, clamped to the gross).
export function itemDiscount(it) {
  const gross = itemGross(it)
  const disc = round2(num(it.itemDiscount))
  if (disc < 0) return 0
  if (disc > gross) return gross
  return disc
}

// Final line total: (gross - item discount) + accessories total.
export function lineTotal(it) {
  return round2(Math.max(0, itemGross(it) - itemDiscount(it)) + accessoryTotal(it))
}

// Flatten an item + its accessories into individual priced rows (for totals/export).
export function flattenItems(items = []) {
  const rows = []
  for (const it of items) {
    rows.push({ ...it, kind: 'item' })
    for (const a of it.accessories || []) {
      rows.push({
        ...a,
        kind: 'accessory',
        parentId: it.id,
        parentName: it.name,
      })
    }
  }
  return rows
}

// ---- totals ------------------------------------------------------------

// Compute invoice totals from line items + adjustments.
// `subtotal` is the GROSS amount (items + accessories, before any discount).
// Order: subtotal -> minus per-item discounts -> minus bill discount
//        -> tax on discounted amount -> + shipping -> optional round-off.
export function computeTotals({
  items = [],
  discountType = 'flat',
  discountValue = 0,
  taxRate = 0,
  shipping = 0,
  roundOff = false,
}) {
  const subtotal = round2(
    items.reduce((sum, it) => sum + itemGross(it) + accessoryTotal(it), 0),
  )
  const itemDiscountTotal = round2(items.reduce((sum, it) => sum + itemDiscount(it), 0))
  const afterItemDiscount = round2(subtotal - itemDiscountTotal)

  let discountAmount =
    discountType === 'percent'
      ? round2((afterItemDiscount * num(discountValue)) / 100)
      : round2(num(discountValue))

  if (discountAmount > afterItemDiscount) discountAmount = afterItemDiscount
  if (discountAmount < 0) discountAmount = 0

  const taxable = round2(afterItemDiscount - discountAmount)
  const taxAmount = round2((taxable * num(taxRate)) / 100)
  const ship = round2(num(shipping))
  const rawTotal = round2(taxable + taxAmount + ship)
  const total = roundOff ? Math.round(rawTotal) : rawTotal
  const roundOffAmount = round2(total - rawTotal)

  return { subtotal, itemDiscountTotal, discountAmount, taxAmount, total, rawTotal, roundOffAmount, taxable, afterItemDiscount }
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
