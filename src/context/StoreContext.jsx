import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react'
import { loadDb, saveDb, clearDb } from '../utils/storage'
import { seedDb, emptyDb, defaultSettings } from '../data/seed'
import { uid, round2, num } from '../utils/format'
import { computeTotals, nextInvoiceNo, paymentStatus } from '../utils/invoice'

const StoreContext = createContext(null)

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used within <StoreProvider>')
  return ctx
}

function normalize(db) {
  if (!db || typeof db !== 'object') return null
  return {
    customers: Array.isArray(db.customers) ? db.customers : [],
    products: Array.isArray(db.products) ? db.products : [],
    bills: Array.isArray(db.bills) ? db.bills : [],
    settings: { ...defaultSettings, ...(db.settings || {}) },
    meta: { invoiceSeq: 0, ...(db.meta || {}) },
  }
}

// ---- stock helpers (pure) ----
function addDelta(deltas, productId, qty) {
  if (!productId) return
  deltas.set(productId, (deltas.get(productId) || 0) + num(qty))
}

function applyStock(products, items, sign) {
  // sign = -1 to deduct (selling), +1 to restore
  const deltas = new Map()
  for (const it of items || []) {
    addDelta(deltas, it.productId, it.qty)
    // extra accessories can also reference inventory products
    for (const a of it.accessories || []) addDelta(deltas, a.productId, a.qty)
  }
  if (deltas.size === 0) return products
  return products.map((p) => {
    const d = deltas.get(p.id)
    if (!d) return p
    return { ...p, stock: round2(num(p.stock) + sign * d), updatedAt: new Date().toISOString() }
  })
}
const deductStock = (products, items) => applyStock(products, items, -1)
const restoreStock = (products, items) => applyStock(products, items, +1)

export function StoreProvider({ children }) {
  const [db, setDb] = useState(() => normalize(loadDb()) || seedDb())

  // persist on every change
  useEffect(() => {
    saveDb(db)
  }, [db])

  // apply theme to <html>
  useEffect(() => {
    document.documentElement.dataset.theme = db.settings.theme === 'dark' ? 'dark' : 'light'
  }, [db.settings.theme])

  const update = useCallback((fn) => setDb((prev) => fn(prev)), [])

  // ---------------- customers ----------------
  const addCustomer = useCallback(
    (data) => {
      const now = new Date().toISOString()
      const customer = { id: uid(), createdAt: now, updatedAt: now, ...data }
      update((d) => ({ ...d, customers: [customer, ...d.customers] }))
      return customer
    },
    [update],
  )

  const updateCustomer = useCallback(
    (id, data) => {
      update((d) => ({
        ...d,
        customers: d.customers.map((c) =>
          c.id === id ? { ...c, ...data, id, updatedAt: new Date().toISOString() } : c,
        ),
      }))
    },
    [update],
  )

  const deleteCustomer = useCallback(
    (id) => {
      update((d) => ({
        ...d,
        customers: d.customers.filter((c) => c.id !== id),
        // bills keep their own customer snapshot; detach the link
        bills: d.bills.map((b) => (b.customerId === id ? { ...b, customerId: null } : b)),
      }))
    },
    [update],
  )

  // ---------------- products ----------------
  const addProduct = useCallback(
    (data) => {
      const now = new Date().toISOString()
      const product = { id: uid(), createdAt: now, updatedAt: now, ...data }
      update((d) => ({ ...d, products: [product, ...d.products] }))
      return product
    },
    [update],
  )

  const updateProduct = useCallback(
    (id, data) => {
      update((d) => ({
        ...d,
        products: d.products.map((p) =>
          p.id === id ? { ...p, ...data, id, updatedAt: new Date().toISOString() } : p,
        ),
      }))
    },
    [update],
  )

  const deleteProduct = useCallback(
    (id) => {
      update((d) => ({ ...d, products: d.products.filter((p) => p.id !== id) }))
    },
    [update],
  )

  const adjustStock = useCallback(
    (id, delta) => {
      update((d) => ({
        ...d,
        products: d.products.map((p) =>
          p.id === id
            ? { ...p, stock: round2(num(p.stock) + num(delta)), updatedAt: new Date().toISOString() }
            : p,
        ),
      }))
    },
    [update],
  )

  // ---------------- bills ----------------
  // Returns the bill id. Adjusts inventory stock. Safe to call for create or edit.
  const saveBill = useCallback(
    (input, existingId = null) => {
      const now = new Date().toISOString()
      let bills = [...db.bills]
      let products = db.products.map((p) => ({ ...p }))
      let seq = db.meta.invoiceSeq || 0
      let createdAt = now

      if (existingId) {
        const idx = bills.findIndex((b) => b.id === existingId)
        if (idx >= 0) {
          createdAt = bills[idx].createdAt || now
          products = restoreStock(products, bills[idx].items) // undo previous effect
          bills.splice(idx, 1)
        }
      }

      const items = (input.items || []).map((it) => ({
        id: it.id || uid(),
        productId: it.productId || null,
        name: (it.name || '').trim(),
        unit: it.unit || '',
        qty: round2(num(it.qty)),
        price: round2(num(it.price)),
        itemDiscount: round2(Math.max(0, num(it.itemDiscount))),
        // extra accessories bundled with this bill item
        accessories: (it.accessories || [])
          .map((a) => ({
            id: a.id || uid(),
            productId: a.productId || null,
            name: (a.name || '').trim(),
            unit: a.unit || '',
            qty: round2(num(a.qty)),
            price: round2(num(a.price)),
          }))
          .filter((a) => a.name !== ''),
      }))

      const totals = computeTotals({
        items,
        discountType: input.discountType || 'flat',
        discountValue: num(input.discountValue),
        taxRate: num(input.taxRate),
        shipping: num(input.shipping),
        roundOff: !!input.roundOff,
      })

      const amountPaid = round2(Math.max(0, num(input.amountPaid)))
      const { status, balance } = paymentStatus(totals.total, amountPaid)

      const id = existingId || uid()
      const invoiceNo =
        (input.invoiceNo && String(input.invoiceNo).trim()) ||
        nextInvoiceNo(db.settings.invoicePrefix, seq + 1)

      // derived totals always win over anything passed in
      const bill = {
        ...input,
        id,
        invoiceNo,
        date: input.date || now.slice(0, 10),
        createdAt,
        updatedAt: now,
        items,
        ...totals,
        roundOff: !!input.roundOff,
        dueDate: input.dueDate || '',
        terms: (input.terms || '').trim(),
        customerGstin: (input.customerGstin || '').trim(),
        amountPaid,
        balance,
        status,
      }

      products = deductStock(products, items)
      bills = [bill, ...bills]
      if (!existingId) seq += 1

      setDb({ ...db, bills, products, meta: { ...db.meta, invoiceSeq: seq } })
      return id
    },
    [db],
  )

  const deleteBill = useCallback(
    (id) => {
      update((d) => {
        const bill = d.bills.find((b) => b.id === id)
        if (!bill) return d
        const products = restoreStock(d.products.map((p) => ({ ...p })), bill.items)
        return { ...d, bills: d.bills.filter((b) => b.id !== id), products }
      })
    },
    [update],
  )

  // ---------------- settings / data ----------------
  const updateSettings = useCallback(
    (data) => update((d) => ({ ...d, settings: { ...d.settings, ...data } })),
    [update],
  )

  const setTheme = useCallback(
    (theme) => update((d) => ({ ...d, settings: { ...d.settings, theme } })),
    [update],
  )

  const resetAll = useCallback(() => {
    clearDb()
    setDb(emptyDb())
  }, [])

  const loadDemo = useCallback(() => {
    clearDb()
    setDb(seedDb())
  }, [])

  const importBackup = useCallback((json) => {
    const parsed = normalize(JSON.parse(json))
    if (!parsed) throw new Error('Invalid backup file')
    setDb(parsed)
  }, [])

  // ---------------- derived ----------------
  const customerStats = useCallback(
    (customerId) => {
      const bills = db.bills.filter((b) => b.customerId === customerId)
      const totalSpent = round2(bills.reduce((s, b) => s + num(b.total), 0))
      const totalPaid = round2(bills.reduce((s, b) => s + num(b.amountPaid), 0))
      const balance = round2(bills.reduce((s, b) => s + num(b.balance), 0))
      const lastVisit = bills.reduce((latest, b) => (b.date > latest ? b.date : latest), '')
      return { billCount: bills.length, totalSpent, totalPaid, balance, lastVisit, bills }
    },
    [db.bills],
  )

  const lowStockProducts = useMemo(
    () =>
      db.products.filter(
        (p) => num(p.stock) <= num(p.lowStock ?? db.settings.lowStockThreshold),
      ),
    [db.products, db.settings.lowStockThreshold],
  )

  const value = useMemo(
    () => ({
      db,
      settings: db.settings,
      customers: db.customers,
      products: db.products,
      bills: db.bills,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addProduct,
      updateProduct,
      deleteProduct,
      adjustStock,
      saveBill,
      deleteBill,
      updateSettings,
      setTheme,
      resetAll,
      loadDemo,
      importBackup,
      customerStats,
      lowStockProducts,
      nextInvoiceNo: () => nextInvoiceNo(db.settings.invoicePrefix, (db.meta.invoiceSeq || 0) + 1),
    }),
    [
      db,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addProduct,
      updateProduct,
      deleteProduct,
      adjustStock,
      saveBill,
      deleteBill,
      updateSettings,
      setTheme,
      resetAll,
      loadDemo,
      importBackup,
      customerStats,
      lowStockProducts,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
