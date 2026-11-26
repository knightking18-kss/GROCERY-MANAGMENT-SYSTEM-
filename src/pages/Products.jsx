import { useMemo, useState } from 'react'
import { useStore } from '../context/StoreContext'
import { useToast } from '../context/ToastContext'
import PageHeader from '../components/PageHeader'
import SearchInput from '../components/SearchInput'
import EmptyState from '../components/EmptyState'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import ProductForm from '../components/ProductForm'
import { money, num } from '../utils/format'
import { downloadCsv } from '../utils/csv'

export default function Products() {
  const { products, settings, addProduct, updateProduct, deleteProduct, adjustStock, lowStockProducts } = useStore()
  const toast = useToast()
  const sym = settings.currencySymbol

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [onlyLow, setOnlyLow] = useState(false)
  const [sort, setSort] = useState('name')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const categories = useMemo(
    () => ['all', ...[...new Set(products.map((p) => p.category).filter(Boolean))].sort()],
    [products],
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = products.filter((p) => {
      if (category !== 'all' && p.category !== category) return false
      if (onlyLow && !(num(p.stock) <= num(p.lowStock ?? settings.lowStockThreshold))) return false
      if (!q) return true
      return [p.name, p.sku, p.category, p.unit].filter(Boolean).some((f) => String(f).toLowerCase().includes(q))
    })
    list = list.sort((a, b) => {
      switch (sort) {
        case 'name': return a.name.localeCompare(b.name)
        case 'price': return num(b.price) - num(a.price)
        case 'stock': return num(a.stock) - num(b.stock)
        case 'category': return (a.category || '').localeCompare(b.category || '')
        default: return 0
      }
    })
    return list
  }, [products, search, category, onlyLow, sort, settings.lowStockThreshold])

  const stockValue = useMemo(() => products.reduce((s, p) => s + num(p.price) * num(p.stock), 0), [products])

  const handleAdd = (data) => { addProduct(data); toast.success(`Product "${data.name}" added`); setFormOpen(false) }
  const handleEdit = (data) => { updateProduct(editing.id, data); toast.success('Product updated'); setEditing(null) }
  const handleDelete = (p) => { deleteProduct(p.id); toast.success(`Product "${p.name}" removed`); setConfirmDelete(null) }

  const exportCsv = () => {
    const headers = ['Name', 'SKU', 'Category', 'Unit', 'Sale Price', 'Cost Price', 'Stock', 'Low-Stock At', 'Stock Value']
    const data = rows.map((p) => [p.name, p.sku, p.category, p.unit, num(p.price).toFixed(2), num(p.cost).toFixed(2), p.stock, p.lowStock ?? settings.lowStockThreshold, (num(p.price) * num(p.stock)).toFixed(2)])
    downloadCsv(`inventory-${new Date().toISOString().slice(0, 10)}`, headers, data)
    toast.success(`Exported ${rows.length} product${rows.length === 1 ? '' : 's'}`)
  }

  return (
    <div className="page">
      <PageHeader
        title="Inventory"
        subtitle={`${products.length} product${products.length === 1 ? '' : 's'} · stock value ${money(stockValue, sym)} · ${lowStockProducts.length} low on stock`}
        icon="📦"
        actions={
          <>
            <button className="btn btn-ghost" onClick={exportCsv} disabled={rows.length === 0}>⬇ Export CSV</button>
            <button className="btn btn-primary" onClick={() => setFormOpen(true)}>+ Add product</button>
          </>
        }
      />

      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, SKU, category…" className="grow" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter category">
          {categories.map((c) => <option key={c} value={c}>{c === 'all' ? 'All categories' : c}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort products">
          <option value="name">Sort: Name</option>
          <option value="price">Sort: Price</option>
          <option value="stock">Sort: Stock (low first)</option>
          <option value="category">Sort: Category</option>
        </select>
        <label className="checkbox">
          <input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} /> Low stock only
        </label>
      </div>

      {products.length === 0 ? (
        <div className="card"><EmptyState icon="📦" title="No products yet" message="Add grocery items to manage inventory and use them in bills." action={<button className="btn btn-primary" onClick={() => setFormOpen(true)}>+ Add product</button>} /></div>
      ) : rows.length === 0 ? (
        <div className="card"><EmptyState icon="🔍" title="No matches" message="No products match your filters." /></div>
      ) : (
        <div className="card table-card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Product</th><th>Category</th><th>Unit</th>
                  <th className="ta-r">Price</th><th className="ta-r">Cost</th>
                  <th className="ta-r">Stock</th><th className="ta-r">Value</th><th className="ta-r">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const low = num(p.stock) <= num(p.lowStock ?? settings.lowStockThreshold)
                  const out = num(p.stock) <= 0
                  return (
                    <tr key={p.id} className={out ? 'row-danger' : low ? 'row-warn' : ''}>
                      <td>
                        <div className="strong">{p.name}</div>
                        {p.sku && <div className="muted small">SKU {p.sku}</div>}
                      </td>
                      <td><span className="badge badge-gray">{p.category || '—'}</span></td>
                      <td className="muted">{p.unit}</td>
                      <td className="ta-r strong">{money(p.price, sym)}</td>
                      <td className="ta-r muted">{money(p.cost, sym)}</td>
                      <td className="ta-r">
                        <div className="stock-cell">
                          <button className="stock-btn" onClick={() => adjustStock(p.id, -1)} title="Decrease" disabled={num(p.stock) <= 0}>−</button>
                          <span className={`stock-num ${out ? 'text-danger' : low ? 'text-warn' : ''}`}>{p.stock}</span>
                          <button className="stock-btn" onClick={() => adjustStock(p.id, +1)} title="Increase">+</button>
                        </div>
                        {low && <div className="small text-warn">low ≤ {p.lowStock ?? settings.lowStockThreshold}</div>}
                      </td>
                      <td className="ta-r muted">{money(num(p.price) * num(p.stock), sym)}</td>
                      <td className="ta-r">
                        <div className="row-actions">
                          <button className="btn btn-sm btn-ghost" title="Edit" onClick={() => setEditing(p)}>✏️</button>
                          <button className="btn btn-sm btn-ghost danger" title="Delete" onClick={() => setConfirmDelete(p)}>🗑️</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {formOpen && <Modal title="Add product" onClose={() => setFormOpen(false)} size="lg"><ProductForm onSubmit={handleAdd} onCancel={() => setFormOpen(false)} lowStockDefault={settings.lowStockThreshold} /></Modal>}
      {editing && <Modal title="Edit product" onClose={() => setEditing(null)} size="lg"><ProductForm initial={editing} onSubmit={handleEdit} onCancel={() => setEditing(null)} lowStockDefault={settings.lowStockThreshold} /></Modal>}
      {confirmDelete && <ConfirmDialog title="Remove product?" message={`"${confirmDelete.name}" will be removed from inventory. Past bills are not affected.`} onConfirm={() => handleDelete(confirmDelete)} onCancel={() => setConfirmDelete(null)} />}
    </div>
  )
}
