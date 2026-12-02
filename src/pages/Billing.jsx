import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { useToast } from '../context/ToastContext'
import PageHeader from '../components/PageHeader'
import Modal from '../components/Modal'
import CustomerForm from '../components/CustomerForm'
import { money, num, round2, todayISO, uid } from '../utils/format'
import { computeTotals, nextInvoiceNo, paymentStatus, lineTotal, itemGross, itemDiscount, accessoryTotal } from '../utils/invoice'

const PAYMENT_METHODS = ['Cash', 'Card', 'UPI', 'Bank Transfer', 'Wallet', 'Other']

// Quick-add accessory presets shown under each bill item.
const ACCESSORY_PRESETS = [
  'Shopping Bag', 'Paper Bag', 'Gift Wrap', 'Cutlery Set', 'Ice Bag',
  'Silica Gel Pack', 'Sticker / Label', 'Carry Box', 'Free Sample', 'Reusable Bag',
]

const emptyAccessory = () => ({ id: uid(), productId: '', name: '', unit: '', qty: 1, price: 0 })
const emptyItem = () => ({ id: uid(), productId: '', name: '', unit: '', qty: 1, price: 0, itemDiscount: 0, accessories: [] })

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
  const [customerGstin, setCustomerGstin] = useState('')
  const [quickAddOpen, setQuickAddOpen] = useState(false)

  const [invoiceNo, setInvoiceNo] = useState(() => nextInvoiceNo(settings.invoicePrefix, (db.meta.invoiceSeq || 0) + 1))
  const [date, setDate] = useState(todayISO())
  const [dueDate, setDueDate] = useState('')
  const [items, setItems] = useState([emptyItem()])
  const [discountType, setDiscountType] = useState('flat')
  const [discountValue, setDiscountValue] = useState(0)
  const [taxRate, setTaxRate] = useState(settings.taxRate ?? 0)
  const [shipping, setShipping] = useState(0)
  const [roundOff, setRoundOff] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('Cash')
  const [amountPaid, setAmountPaid] = useState('')
  const [paidTouched, setPaidTouched] = useState(false)
  const [notes, setNotes] = useState('')
  const [terms, setTerms] = useState('')
  const [errors, setErrors] = useState({})

  // ---- prefill when editing ----
  useEffect(() => {
    if (!editing) return
    setCustomerId(editing.customerId || '')
    setWalkInName(editing.customerId ? '' : editing.customerName || '')
    setWalkInPhone(editing.customerPhone || '')
    setWalkInAddress(editing.customerAddress || '')
    setCustomerGstin(editing.customerGstin || '')
    setInvoiceNo(editing.invoiceNo || '')
    setDate(editing.date || todayISO())
    setDueDate(editing.dueDate || '')
    setItems(
      (editing.items || []).map((it) => ({
        id: it.id || uid(),
        productId: it.productId || '',
        name: it.name || '',
        unit: it.unit || '',
        qty: it.qty ?? 1,
        price: it.price ?? 0,
        itemDiscount: it.itemDiscount ?? 0,
        accessories: (it.accessories || []).map((a) => ({
          id: a.id || uid(),
          productId: a.productId || '',
          name: a.name || '',
          unit: a.unit || '',
          qty: a.qty ?? 1,
          price: a.price ?? 0,
        })),
      })),
    )
    setDiscountType(editing.discountType || 'flat')
    setDiscountValue(editing.discountValue ?? 0)
    setTaxRate(editing.taxRate ?? settings.taxRate ?? 0)
    setShipping(editing.shipping ?? 0)
    setRoundOff(editing.roundOff ?? false)
    setPaymentMethod(editing.paymentMethod || 'Cash')
    setAmountPaid(String(editing.amountPaid ?? ''))
    setPaidTouched(true)
    setNotes(editing.notes || '')
    setTerms(editing.terms || '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId])

  // ---- totals ----
  const cleanItems = useMemo(
    () =>
      items
        .filter((it) => it.name.trim() !== '')
        .map((it) => ({
          ...it,
          qty: num(it.qty),
          price: round2(num(it.price)),
          itemDiscount: round2(Math.max(0, num(it.itemDiscount))),
          accessories: (it.accessories || [])
            .map((a) => {
              const linked = a.productId ? products.find((p) => p.id === a.productId) : null
              const name = (a.name || '').trim() || (linked ? linked.name : '')
              return { ...a, name, qty: num(a.qty), price: round2(num(a.price)) }
            })
            .filter((a) => a.name !== ''),
        })),
    [items, products],
  )

  const totals = useMemo(
    () => computeTotals({ items: cleanItems, discountType, discountValue, taxRate, shipping, roundOff }),
    [cleanItems, discountType, discountValue, taxRate, shipping, roundOff],
  )

  const effectivePaid = paidTouched ? Math.max(0, num(amountPaid)) : totals.total
  const { status: payStatus, balance } = paymentStatus(totals.total, effectivePaid)

  // ---- stock availability (base products + accessory products) ----
  const stockWarnings = useMemo(() => {
    const restored = new Map()
    const addNeeded = (m, pid, qty) => { if (pid) m.set(pid, (m.get(pid) || 0) + num(qty)) }
    if (editing) {
      for (const it of editing.items || []) {
        addNeeded(restored, it.productId, it.qty)
        for (const a of it.accessories || []) addNeeded(restored, a.productId, a.qty)
      }
    }
    const needed = new Map()
    for (const it of cleanItems) {
      addNeeded(needed, it.productId, it.qty)
      for (const a of it.accessories || []) addNeeded(needed, a.productId, a.qty)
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

  // ---- accessory editing ----
  const addAccessory = (itemId, presetName = '') => {
    const acc = { ...emptyAccessory(), name: presetName }
    // if a matching accessory product exists in inventory, link it
    if (presetName) {
      const p = products.find((x) => x.name.toLowerCase() === presetName.toLowerCase())
      if (p) {
        acc.productId = p.id
        acc.unit = p.unit
        acc.price = num(p.price)
      }
    }
    setItems((list) => list.map((it) => (it.id === itemId ? { ...it, accessories: [...(it.accessories || []), acc] } : it)))
  }

  const setAccessory = (itemId, accId, key, value) =>
    setItems((list) =>
      list.map((it) =>
        it.id === itemId
          ? { ...it, accessories: (it.accessories || []).map((a) => (a.id === accId ? { ...a, [key]: value } : a)) }
          : it,
      ),
    )

  const removeAccessory = (itemId, accId) =>
    setItems((list) =>
      list.map((it) => (it.id === itemId ? { ...it, accessories: (it.accessories || []).filter((a) => a.id !== accId) } : it)),
    )

  const pickAccessoryProduct = (itemId, accId, productId) => {
    if (!productId) {
      setItems((list) =>
        list.map((it) =>
          it.id === itemId
            ? { ...it, accessories: (it.accessories || []).map((a) => (a.id === accId ? { ...a, productId: '', name: '', unit: '', price: 0 } : a)) }
            : it,
        ),
      )
      return
    }
    const p = products.find((x) => x.id === productId)
    if (!p) return
    setItems((list) =>
      list.map((it) =>
        it.id === itemId
          ? {
              ...it,
              accessories: (it.accessories || []).map((a) =>
                a.id === accId ? { ...a, productId, name: p.name, unit: p.unit, price: num(p.price), qty: a.qty || 1 } : a,
              ),
            }
          : it,
      ),
    )
  }

  const accessoryProducts = useMemo(() => products.filter((p) => p.isAccessory), [products])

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
      if (num(it.itemDiscount) < 0) { errs.items = 'Item discount cannot be negative.'; break }
      if (num(it.itemDiscount) > itemGross(it)) { errs.items = `Discount on "${it.name}" cannot exceed its amount.`; break }
      for (const a of it.accessories || []) {
        if (num(a.qty) < 0) { errs.items = 'Accessory quantity cannot be negative.'; break }
        if (num(a.price) < 0) { errs.items = 'Accessory price cannot be negative.'; break }
        if ((a.name || '').trim() === '' && a.productId) { errs.items = 'Accessory needs a name.'; break }
      }
      if (errs.items) break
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
    const customerGstinVal = (customer?.gstin || customerGstin || '').trim()

    const payload = {
      invoiceNo: invoiceNo.trim(),
      date,
      dueDate,
      customerId: customer ? customer.id : null,
      customerName,
      customerPhone,
      customerAddress,
      customerGstin: customerGstinVal,
      items: cleanItems.map((it) => ({
        id: it.id,
        productId: it.productId || null,
        name: it.name.trim(),
        unit: it.unit,
        qty: num(it.qty),
        price: round2(num(it.price)),
        itemDiscount: round2(Math.max(0, num(it.itemDiscount))),
        accessories: (it.accessories || [])
          .filter((a) => (a.name || '').trim() !== '')
          .map((a) => ({
            id: a.id,
            productId: a.productId || null,
            name: (a.name || '').trim(),
            unit: a.unit || '',
            qty: num(a.qty),
            price: round2(num(a.price)),
          })),
      })),
      discountType,
      discountValue: num(discountValue),
      taxRate: num(taxRate),
      shipping: num(shipping),
      roundOff,
      paymentMethod,
      amountPaid: round2(effectivePaid),
      notes: notes.trim(),
      terms: terms.trim(),
    }

    const newId = saveBill(payload, editing ? editing.id : null)
    if (stockWarnings.length) toast.info('Saved, but some items exceeded available stock.')
    toast.success(editing ? 'Bill updated' : `Bill ${invoiceNo || ''} created`.trim())
    navigate(`/bills/${newId}`)
  }

  const resetForm = () => {
    setCustomerId(''); setWalkInName(''); setWalkInPhone(''); setWalkInAddress(''); setCustomerGstin('')
    setInvoiceNo(nextInvoiceNo(settings.invoicePrefix, (db.meta.invoiceSeq || 0) + 1))
    setDate(todayISO()); setDueDate(''); setItems([emptyItem()]); setDiscountType('flat'); setDiscountValue(0)
    setTaxRate(settings.taxRate ?? 0); setShipping(0); setRoundOff(false); setPaymentMethod('Cash'); setAmountPaid(''); setPaidTouched(false); setNotes(''); setTerms(''); setErrors({})
  }

  const selectedCustomer = customerId ? customers.find((x) => x.id === customerId) : null

  return (
    <div className="page">
      <PageHeader
        title={editing ? `Edit ${editing.invoiceNo}` : 'New Bill'}
        subtitle="Create a grocery invoice — pick a customer, add items + extra accessories, take payment."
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
                  <div className="field span-2">
                    <label>Customer GSTIN</label>
                    <input value={customerGstin} onChange={(e) => setCustomerGstin(e.target.value)} placeholder="Optional" />
                  </div>
                </>
              )}

              {selectedCustomer && (
                <div className="field span-2">
                  <div className="customer-chip">
                    <div><strong>{selectedCustomer.name}</strong>{selectedCustomer.phone && <span className="muted"> · {selectedCustomer.phone}</span>}</div>
                    <div className="muted small">{[selectedCustomer.address, selectedCustomer.city, selectedCustomer.state, selectedCustomer.pincode].filter(Boolean).join(', ') || 'No address on file'}</div>
                    {selectedCustomer.gstin && <div className="muted small">GSTIN: {selectedCustomer.gstin}</div>}
                  </div>
                </div>
              )}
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
                <label>Due date</label>
                <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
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
              <h3>🛒 Items &amp; extra accessories</h3>
              <button type="button" className="btn btn-sm btn-primary" onClick={addItem}>+ Add item</button>
            </div>

            {errors.items && <div className="field-error banner">{errors.items}</div>}

            <div className="items-table">
              <div className="items-head">
                <span className="col-item">Item</span>
                <span className="col-unit">Unit</span>
                <span className="col-qty">Qty</span>
                <span className="col-price">Price</span>
                <span className="col-discount">Discount</span>
                <span className="col-total ta-r">Total</span>
                <span className="col-act" />
              </div>

              {items.map((it) => {
                const prod = it.productId ? products.find((p) => p.id === it.productId) : null
                const gross = itemGross(it)
                const disc = itemDiscount(it)
                const accTotal = accessoryTotal(it)
                const total = lineTotal(it)
                const accs = it.accessories || []
                return (
                  <div className="item-row" key={it.id}>
                    <div className="col-item">
                      <div className="item-row-top">
                        <select
                          className="item-product"
                          value={it.productId || ''}
                          onChange={(e) => pickProduct(it.id, e.target.value)}
                          aria-label="Pick product"
                        >
                          <option value="">Custom item…</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>{p.isAccessory ? '🎁 ' : ''}{p.name} ({p.stock} {p.unit})</option>
                          ))}
                        </select>
                      </div>
                      <input
                        className="item-name"
                        value={it.name}
                        onChange={(e) => setItem(it.id, 'name', e.target.value)}
                        placeholder="Item name"
                        aria-label="Item name"
                      />
                      {prod && num(it.qty) > num(prod.stock) && <span className="small text-warn">only {prod.stock} {prod.unit} in stock</span>}

                      {/* ---------- extra accessories ---------- */}
                      <div className="accessory-section">
                        <div className="accessory-head">
                          <span className="accessory-title">🎁 Extra accessories</span>
                          {accTotal > 0 && <span className="muted small">+{money(accTotal, sym)}</span>}
                        </div>

                        {accs.map((a) => {
                          const accProd = a.productId ? products.find((p) => p.id === a.productId) : null
                          const accTotalRow = round2(num(a.qty) * num(a.price))
                          return (
                            <div className="accessory-row" key={a.id}>
                              <select
                                className="acc-product"
                                value={a.productId || ''}
                                onChange={(e) => pickAccessoryProduct(it.id, a.id, e.target.value)}
                                aria-label="Pick accessory"
                              >
                                <option value="">Custom accessory…</option>
                                {accessoryProducts.length > 0 && (
                                  <optgroup label="Accessories">
                                    {accessoryProducts.map((p) => <option key={`acc-${p.id}`} value={p.id}>🎁 {p.name} ({p.stock} {p.unit})</option>)}
                                  </optgroup>
                                )}
                                <optgroup label="All products">
                                  {products.filter((p) => !p.isAccessory).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.stock} {p.unit})</option>)}
                                </optgroup>
                              </select>
                              <input
                                className="acc-name"
                                value={a.name}
                                onChange={(e) => setAccessory(it.id, a.id, 'name', e.target.value)}
                                placeholder="Accessory name"
                                aria-label="Accessory name"
                              />
                              <input
                                className="acc-unit"
                                value={a.unit}
                                onChange={(e) => setAccessory(it.id, a.id, 'unit', e.target.value)}
                                placeholder="unit"
                                aria-label="Accessory unit"
                              />
                              <input
                                className="acc-qty"
                                type="number" min="0" step="1"
                                value={a.qty}
                                onChange={(e) => setAccessory(it.id, a.id, 'qty', e.target.value)}
                                aria-label="Accessory qty"
                              />
                              <input
                                className="acc-price"
                                type="number" min="0" step="0.01"
                                value={a.price}
                                onChange={(e) => setAccessory(it.id, a.id, 'price', e.target.value)}
                                aria-label="Accessory price"
                              />
                              <span className="acc-total ta-r">{money(accTotalRow, sym)}</span>
                              <button type="button" className="icon-btn danger" onClick={() => removeAccessory(it.id, a.id)} aria-label="Remove accessory">✕</button>
                              {accProd && num(a.qty) > num(accProd.stock) && <span className="small text-warn acc-warn">only {accProd.stock} {accProd.unit} in stock</span>}
                            </div>
                          )
                        })}

                        <div className="accessory-add-row">
                          <button type="button" className="btn btn-xs btn-ghost" onClick={() => addAccessory(it.id)}>+ Add accessory</button>
                          <div className="acc-presets">
                            {ACCESSORY_PRESETS.map((name) => (
                              <button type="button" key={name} className="acc-chip" onClick={() => addAccessory(it.id, name)}>+ {name}</button>
                            ))}
                          </div>
                        </div>
                      </div>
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
                    <div className="col-discount">
                      <input
                        type="number" min="0" step="0.01" value={it.itemDiscount ?? 0}
                        onChange={(e) => setItem(it.id, 'itemDiscount', e.target.value)}
                        aria-label="Item discount"
                        title="Discount off this item"
                      />
                    </div>
                    <div className="col-total ta-r strong">
                      {money(total, sym)}
                      {(disc > 0 || accTotal > 0) && (
                        <div className="muted small total-breakdown">
                          {money(gross, sym)}{disc > 0 ? ` − ${money(disc, sym)}` : ''}{accTotal > 0 ? ` + ${money(accTotal, sym)}` : ''}
                        </div>
                      )}
                    </div>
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
            <div className="card-head"><h3>📝 Notes &amp; terms</h3></div>
            <div className="form-grid">
              <div className="field">
                <label>Notes for this bill</label>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Any note for this bill…" />
              </div>
              <div className="field">
                <label>Payment terms</label>
                <textarea value={terms} onChange={(e) => setTerms(e.target.value)} rows={3} placeholder="e.g. Payment due within 7 days. No returns after 3 days." />
              </div>
            </div>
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
              <label className="checkbox span-2" title="Round the grand total to the nearest whole unit">
                <input type="checkbox" checked={roundOff} onChange={(e) => setRoundOff(e.target.checked)} />
                Round off total to nearest {sym}1
              </label>
            </div>

            <div className="summary-lines">
              <div className="summary-row"><span>Subtotal</span><span>{money(totals.subtotal, sym)}</span></div>
              {totals.itemDiscountTotal > 0 && <div className="summary-row"><span>Item discounts</span><span>− {money(totals.itemDiscountTotal, sym)}</span></div>}
              <div className="summary-row"><span>Discount</span><span>− {money(totals.discountAmount, sym)}</span></div>
              <div className="summary-row"><span>Tax{num(taxRate) ? ` (${num(taxRate)}%)` : ''}</span><span>+ {money(totals.taxAmount, sym)}</span></div>
              <div className="summary-row"><span>Shipping</span><span>+ {money(num(shipping), sym)}</span></div>
              {roundOff && <div className="summary-row roundoff"><span>Round off</span><span>{totals.roundOffAmount >= 0 ? '+' : '−'} {money(Math.abs(totals.roundOffAmount), sym)}</span></div>}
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
