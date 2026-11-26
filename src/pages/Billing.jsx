import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { useToast } from '../context/ToastContext'
import PageHeader from '../components/PageHeader'
import Modal from '../components/Modal'
import CustomerForm from '../components/CustomerForm'
import { money, num, round2, todayISO, uid } from '../utils/format'
import { computeTotals, nextInvoiceNo, paymentStatus } from '../utils/invoice'

const PAYMENT_METHODS = ['Cash', 'Card', 'UPI', 'Bank Transfer', 'Wallet', 'Other']

const emptyItem = () => ({ id: uid(), productId: '', name: '', unit: '', qty: 1, price: 0 })

export default function Billing() {
  const { id: editId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()

  const { db, settings, customers, products, bills, addCustomer, saveBill } = useStore()
  const sym = settings.currencySymbol
  const editing = editId ? bills.find((b) => b.id === editId) : null

  const [customerId, setCustomerId] = useState(searchParams.get('customer') || '')
  const [walkInName, setWalkInName] = useState('')
  const [walkInPhone, setWalkInPhone] = useState('')
  const [walkInAddress, setWalkInAddress] = useState('')
  const [quickAddOpen, setQuickAddOpen] = useState(false)

  const [invoiceNo, setInvoiceNo] = useState(() => nextInvoiceNo(settings.invoicePrefix, (db.meta.invoiceSeq || 0) + 1))
  const [date, setDate] = useState(todayISO())
  const [items, setItems] = useState([emptyItem()])
  const [discountType, setDiscountType] = useState('flat')
  const [discountValue, setDiscountValue] = useState(0)
  const [taxRate, setTaxRate] = useState(settings.taxRate ?? 0)
  const [shipping, setShipping] = useState(0)
  const [paymentMethod, setPaymentMethod] = useState('Cash')
  const [amountPaid, setAmountPaid] = useState('')
  const [paidTouched, setPaidTouched] = useState(false)
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState({})

  // ---- prefill when editing ----
  useEffect(() => {
    if (!editing) return
    setCustomerId(editing.customerId || '')
    setWalkInName(editing.customerId ? '' : editing.customerName || '')
    setWalkInPhone(editing.customerPhone || '')
    setWalkInAddress(editing.customerAddress || '')
    setInvoiceNo(editing.invoiceNo || '')
    setDate(editing.date || todayISO())
    setItems(
      (editing.items || []).map((it) => ({
        id: it.id || uid(),
        productId: it.productId || '',
        name: it.name || '',
        unit: it.unit || '',
        qty: it.qty ?? 1,
        price: it.price ?? 0,
      })),
    )
    setDiscountType(editing.discountType || 'flat')
    setDiscountValue(editing.discountValue ?? 0)
    setTaxRate(editing.taxRate ?? settings.taxRate ?? 0)
    setShipping(editing.shipping ?? 0)
    setPaymentMethod(editing.paymentMethod || 'Cash')
    setAmountPaid(String(editing.amountPaid ?? ''))
    setPaidTouched(true)
    setNotes(editing.notes || '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId])

  // ---- totals ----
  const cleanItems = useMemo(
    () =>
      items
        .filter((it) => it.name.trim() !== '')
        .map((it) => ({ ...it, qty: num(it.qty), price: round2(num(it.price)) })),
    [items],
  )

  const totals = useMemo(
    () => computeTotals({ items: cleanItems, discountType, discountValue, taxRate, shipping }),
    [cleanItems, discountType, discountValue, taxRate, shipping],
  )

  const effectivePaid = paidTouched ? Math.max(0, num(amountPaid)) : totals.total
  const { status: payStatus, balance } = paymentStatus(totals.total, effectivePaid)

  // ---- stock availability ----
  const stockWarnings = useMemo(() => {
    // available stock per product = current stock + amounts already used by this bill when editing
    const restored = new Map()
    if (editing) {
      for (const it of editing.items || []) {
        if (it.productId) restored.set(it.productId, (restored.get(it.productId) || 0) + num(it.qty))
      }
    }
    const needed = new Map()
    for (const it of cleanItems) {
      if (it.productId) needed.set(it.productId, (needed.get(it.productId) || 0) + num(it.qty))
    }
    const warns = []
    for (const [pid, qty] of needed) {
      const p = products.find((x) => x.id === pid)
      if (!p) continue
      const available = num(p.stock) + (restored.get(pid) || 0)
      if (qty > available) warns.push(`${p.name}: need ${qty} ${p.unit}, only ${available} in stock`)
    }
    return warns
  }, [cleanItems, products, editing])

  // ---- item editing ----
  const setItem = (itemId, key, value) =>
    setItems((list) => list.map((it) => (it.id === itemId ? { ...it, [key]: value } : it)))

  const addItem = () => setItems((list) => [...list, emptyItem()])
  const removeItem = (itemId) => setItems((list) => (list.length > 1 ? list.filter((it) => it.id !== itemId) : [emptyItem()]))

  const pickProduct = (itemId, productId) => {
    if (!productId) {
      setItems((list) => list.map((it) => (it.id === itemId ? { ...it, productId: '', name: '', unit: '', price: 0 } : it)))
      return
    }
    const p = products.find((x) => x.id === productId)
    if (!p) return
    setItems((list) =>
      list.map((it) =>
        it.id === itemId
          ? { ...it, productId, name: p.name, unit: p.unit, price: num(p.price), qty: it.qty || 1 }
          : it,
      ),
    )
  }

  const adjustQty = (itemId, delta) =>
    setItems((list) =>
      list.map((it) => (it.id === itemId ? { ...it, qty: Math.max(0, round2(num(it.qty) + delta)) } : it)),
    )

  // ---- quick add customer ----
  const handleQuickAdd = (data) => {
    const c = addCustomer(data)
    setCustomerId(c.id)
    setQuickAddOpen(false)
    toast.success(`Customer "${data.name}" added`)
  }

  // ---- submit ----
  const validate = () => {
    const errs = {}
    if (cleanItems.length === 0) errs.items = 'Add at least one item with a name.'
    for (const it of cleanItems) {
      if (num(it.qty) <= 0) { errs.items = 'Every item needs a quantity greater than 0.'; break }
      if (num(it.price) < 0) { errs.items = 'Prices cannot be negative.'; break }
    }
    if (!customerId && !walkInName.trim() && !editing?.customerName) {
      // walk-in allowed with default name; not an error
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSave = (e) => {
    e?.preventDefault?.()
    if (!validate()) return

    const customer = customers.find((c) => c.id === customerId)
    const customerName = customer
      ? customer.name
      : walkInName.trim() || (editing?.customerName && !editing?.customerId ? editing.customerName : 'Walk-in Customer')
    const customerPhone = customer ? customer.phone : walkInPhone.trim()
    const customerAddress = customer
      ? [customer.address, customer.city, customer.state, customer.pincode].filter(Boolean).join(', ')
      : walkInAddress.trim()

    const payload = {
      invoiceNo: invoiceNo.trim(),
      date,
      customerId: customer ? customer.id : null,
      customerName,
      customerPhone,
      customerAddress,
      items: cleanItems.map((it) => ({
        id: it.id, productId: it.productId || null, name: it.name.trim(), unit: it.unit, qty: num(it.qty), price: round2(num(it.price)),
      })),
      discountType,
      discountValue: num(discountValue),
      taxRate: num(taxRate),
      shipping: num(shipping),
      paymentMethod,
      amountPaid: round2(effectivePaid),
      notes: notes.trim(),
    }

    const newId = saveBill(payload, editing ? editing.id : null)
    if (stockWarnings.length) toast.info('Saved, but some items exceeded available stock.')
    toast.success(editing ? 'Bill updated' : `Bill ${invoiceNo || ''} created`.trim())
    navigate(`/bills/${newId}`)
  }

  const resetForm = () => {
    setCustomerId(''); setWalkInName(''); setWalkInPhone(''); setWalkInAddress('')
    setInvoiceNo(nextInvoiceNo(settings.invoicePrefix, (db.meta.invoiceSeq || 0) + 1))
    setDate(todayISO()); setItems([emptyItem()]); setDiscountType('flat'); setDiscountValue(0)
    setTaxRate(settings.taxRate ?? 0); setShipping(0); setPaymentMethod('Cash'); setAmountPaid(''); setPaidTouched(false); setNotes(''); setErrors({})
  }

  return (
    <div className="page">
      <PageHeader
        title={editing ? `Edit ${editing.invoiceNo}` : 'New Bill'}
        subtitle="Create a grocery invoice — pick a customer, add items, take payment."
        icon="🧾"
        actions={
          editing ? <button className="btn btn-ghost" onClick={() => navigate(`/bills/${editing.id}`)}>← Back</button> : null
        }
      />

      <form onSubmit={handleSave} className="billing-layout">
        {/* LEFT: customer + meta */}
        <div className="billing-main">
          {/* Customer */}
          <div className="card">
            <div className="card-head"><h3>👤 Customer</h3></div>
            <div className="form-grid">
              <div className="field span-2">
                <label>Customer</label>
                <div className="input-row">
                  <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                    <option value="">— Walk-in customer —</option>
                    {customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>)}
                  </select>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQuickAddOpen(true)}>+ New</button>
                </div>
              </div>

              {!customerId && (
                <>
                  <div className="field">
                    <label>Name</label>
                    <input value={walkInName} onChange={(e) => setWalkInName(e.target.value)} placeholder="Walk-in Customer" />
                  </div>
                  <div className="field">
                    <label>Phone</label>
                    <input value={walkInPhone} onChange={(e) => setWalkInPhone(e.target.value)} placeholder="Optional" inputMode="tel" />
                  </div>
                  <div className="field span-2">
                    <label>Address</label>
                    <input value={walkInAddress} onChange={(e) => setWalkInAddress(e.target.value)} placeholder="Optional" />
                  </div>
                </>
              )}

              {customerId && (() => {
                const c = customers.find((x) => x.id === customerId)
                return c ? (
                  <div className="field span-2">
                    <div className="customer-chip">
                      <div><strong>{c.name}</strong>{c.phone && <span className="muted"> · {c.phone}</span>}</div>
                      <div className="muted small">{[c.address, c.city, c.state, c.pincode].filter(Boolean).join(', ') || 'No address on file'}</div>
                    </div>
                  </div>
                ) : null
              })()}
            </div>
          </div>

          {/* Invoice meta */}
          <div className="card">
            <div className="card-head"><h3>🧾 Invoice details</h3></div>
            <div className="form-grid three">
              <div className="field">
                <label>Invoice no.</label>
                <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} placeholder="Auto" />
              </div>
              <div className="field">
                <label>Date</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="field">
                <label>Payment method</label>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* Items */}
          <div className="card">
            <div className="card-head">
              <h3>🛒 Items</h3>
              <button type="button" className="btn btn-sm btn-ghost" onClick={addItem}>+ Add item</button>
            </div>

            {errors.items && <div className="field-error banner">{errors.items}</div>}

            <div className="items-table">
              <div className="items-head">
                <span className="col-item">Item</span>
                <span className="col-unit">Unit</span>
                <span className="col-qty">Qty</span>
                <span className="col-price">Price</span>
                <span className="col-total ta-r">Total</span>
                <span className="col-act" />
              </div>

              {items.map((it) => {
                const prod = it.productId ? products.find((p) => p.id === it.productId) : null
                const lineTotal = round2(num(it.qty) * num(it.price))
                return (
                  <div className="item-row" key={it.id}>
                    <div className="col-item">
                      <select
                        className="item-product"
                        value={it.productId || ''}
                        onChange={(e) => pickProduct(it.id, e.target.value)}
                        aria-label="Pick product"
                      >
                        <option value="">Custom item…</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>{p.name} ({p.stock} {p.unit})</option>
                        ))}
                      </select>
                      <input
                        className="item-name"
                        value={it.name}
                        onChange={(e) => setItem(it.id, 'name', e.target.value)}
                        placeholder="Item name"
                        aria-label="Item name"
                      />
                      {prod && num(it.qty) > num(prod.stock) && <span className="small text-warn">only {prod.stock} {prod.unit} in stock</span>}
                    </div>
                    <div className="col-unit">
                      <input value={it.unit} onChange={(e) => setItem(it.id, 'unit', e.target.value)} placeholder="unit" aria-label="Unit" />
                    </div>
                    <div className="col-qty">
                      <div className="qty-stepper">
                        <button type="button" onClick={() => adjustQty(it.id, -1)} aria-label="Decrease qty">−</button>
                        <input
                          type="number" min="0" step="1" value={it.qty}
                          onChange={(e) => setItem(it.id, 'qty', e.target.value)}
                          aria-label="Quantity"
                        />
                        <button type="button" onClick={() => adjustQty(it.id, +1)} aria-label="Increase qty">+</button>
                      </div>
                    </div>
                    <div className="col-price">
                      <input type="number" min="0" step="0.01" value={it.price} onChange={(e) => setItem(it.id, 'price', e.target.value)} aria-label="Price" />
                    </div>
                    <div className="col-total ta-r strong">{money(lineTotal, sym)}</div>
                    <div className="col-act">
                      <button type="button" className="icon-btn danger" onClick={() => removeItem(it.id)} aria-label="Remove item">🗑️</button>
                    </div>
                  </div>
                )
              })}
            </div>

            {stockWarnings.length > 0 && (
              <div className="stock-warn">
                <strong>⚠️ Stock check:</strong>
                <ul>{stockWarnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
                <span className="muted small">You can still save — stock will go negative.</span>
              </div>
            )}
          </div>

          {/* Notes */}
          <div className="card">
            <div className="card-head"><h3>📝 Notes</h3></div>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Any note for this bill…" />
          </div>
        </div>

        {/* RIGHT: summary + payment */}
        <aside className="billing-side">
          <div className="card summary-card">
            <div className="card-head"><h3>💰 Summary</h3></div>

            <div className="form-grid">
              <div className="field">
                <label>Discount</label>
                <div className="input-row">
                  <input type="number" min="0" step="0.01" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} style={{ flex: 1 }} />
                  <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} style={{ width: 90 }}>
                    <option value="flat">{sym}</option>
                    <option value="percent">%</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Tax rate %</label>
                <input type="number" min="0" step="0.01" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} />
              </div>
              <div className="field span-2">
                <label>Shipping / charges {sym}</label>
                <input type="number" min="0" step="0.01" value={shipping} onChange={(e) => setShipping(e.target.value)} />
              </div>
            </div>

            <div className="summary-lines">
              <div className="summary-row"><span>Subtotal</span><span>{money(totals.subtotal, sym)}</span></div>
              <div className="summary-row"><span>Discount</span><span>− {money(totals.discountAmount, sym)}</span></div>
              <div className="summary-row"><span>Tax{num(taxRate) ? ` (${num(taxRate)}%)` : ''}</span><span>+ {money(totals.taxAmount, sym)}</span></div>
              <div className="summary-row"><span>Shipping</span><span>+ {money(num(shipping), sym)}</span></div>
              <div className="summary-row total"><span>Total</span><span>{money(totals.total, sym)}</span></div>
            </div>

            <div className="form-grid" style={{ marginTop: 14 }}>
              <div className="field span-2">
                <label>Amount paid {sym}</label>
                <input
                  type="number" min="0" step="0.01"
                  value={paidTouched ? amountPaid : round2(totals.total)}
                  onChange={(e) => { setPaidTouched(true); setAmountPaid(e.target.value) }}
                />
              </div>
              <div className="field span-2">
                <div className="pay-status">
                  <span className="muted">Balance due</span>
                  <strong className={balance > 0 ? 'text-danger' : 'text-success'}>{money(balance, sym)}</strong>
                </div>
                <div className="pay-status">
                  <span className="muted">Status</span>
                  <span className={`badge ${payStatus === 'paid' ? 'badge-green' : payStatus === 'partial' ? 'badge-amber' : 'badge-rose'}`}>
                    {payStatus === 'paid' ? 'Paid' : payStatus === 'partial' ? 'Partial' : 'Unpaid'}
                  </span>
                </div>
              </div>
            </div>

            <div className="billing-actions">
              <button type="submit" className="btn btn-primary btn-block btn-lg">{editing ? '💾 Save changes' : '💾 Save bill'}</button>
              {!editing && <button type="button" className="btn btn-ghost btn-block" onClick={resetForm}>Reset</button>}
            </div>
          </div>
        </aside>
      </form>

      {quickAddOpen && (
        <Modal title="Add customer" onClose={() => setQuickAddOpen(false)} size="lg">
          <CustomerForm existing={customers} onSubmit={handleQuickAdd} onCancel={() => setQuickAddOpen(false)} />
        </Modal>
      )}
    </div>
  )
}
