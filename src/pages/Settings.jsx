import { useState, useEffect } from 'react'
import { useStore } from '../context/StoreContext'
import { useToast } from '../context/ToastContext'
import PageHeader from '../components/PageHeader'
import ConfirmDialog from '../components/ConfirmDialog'
import { exportBackup } from '../utils/storage'
import { downloadFile } from '../utils/csv'

const CURRENCIES = [
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (₹)' },
  { code: 'USD', symbol: '$', label: 'US Dollar ($)' },
  { code: 'EUR', symbol: '€', label: 'Euro (€)' },
  { code: 'GBP', symbol: '£', label: 'British Pound (£)' },
  { code: 'AED', symbol: 'AED', label: 'UAE Dirham (AED)' },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar (A$)' },
  { code: 'CAD', symbol: 'C$', label: 'Canadian Dollar (C$)' },
  { code: 'JPY', symbol: '¥', label: 'Japanese Yen (¥)' },
]

export default function Settings() {
  const { settings, updateSettings, resetAll, loadDemo, importBackup, db, customers, products, bills } = useStore()
  const toast = useToast()
  const [form, setForm] = useState({ ...settings })
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmDemo, setConfirmDemo] = useState(false)

  // keep local form in sync when settings change externally (restore / demo / reset / save)
  useEffect(() => { setForm({ ...settings }) }, [settings])

  const set = (key) => (e) => setForm((s) => ({ ...s, [key]: e.target.value }))

  const save = (e) => {
    e.preventDefault()
    updateSettings({
      ...form,
      taxRate: Number(form.taxRate) || 0,
      lowStockThreshold: Number(form.lowStockThreshold) || 0,
    })
    toast.success('Settings saved')
  }

  const setCurrency = (code) => {
    const cur = CURRENCIES.find((c) => c.code === code)
    setForm((s) => ({ ...s, currency: code, currencySymbol: cur ? cur.symbol : s.currencySymbol }))
  }

  const backup = () => {
    downloadFile(`grocerymart-backup-${new Date().toISOString().slice(0, 10)}.json`, exportBackup(db), 'application/json')
    toast.success('Backup downloaded')
  }

  const restore = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        importBackup(String(reader.result))
        
        toast.success('Backup restored')
      } catch (err) {
        toast.error('Invalid backup file: ' + err.message)
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <div className="page">
      <PageHeader title="Settings" subtitle="Shop profile, billing defaults, currency & data" icon="⚙" />

      <form onSubmit={save} className="settings-grid">
        <div className="card">
          <div className="card-head"><h3>🏪 Shop profile</h3></div>
          <div className="form-grid">
            <div className="field span-2"><label>Shop name</label><input value={form.shopName ?? ''} onChange={set('shopName')} /></div>
            <div className="field span-2"><label>Tagline</label><input value={form.tagline ?? ''} onChange={set('tagline')} /></div>
            <div className="field span-2"><label>Address</label><input value={form.address ?? ''} onChange={set('address')} /></div>
            <div className="field"><label>City</label><input value={form.city ?? ''} onChange={set('city')} /></div>
            <div className="field"><label>State</label><input value={form.state ?? ''} onChange={set('state')} /></div>
            <div className="field"><label>Pincode</label><input value={form.pincode ?? ''} onChange={set('pincode')} /></div>
            <div className="field"><label>Phone</label><input value={form.phone ?? ''} onChange={set('phone')} /></div>
            <div className="field"><label>Email</label><input value={form.email ?? ''} onChange={set('email')} /></div>
            <div className="field"><label>GSTIN</label><input value={form.gstin ?? ''} onChange={set('gstin')} /></div>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>🧾 Billing defaults</h3></div>
          <div className="form-grid">
            <div className="field">
              <label>Currency</label>
              <select value={form.currency ?? 'INR'} onChange={(e) => setCurrency(e.target.value)}>
                {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Currency symbol</label>
              <input value={form.currencySymbol ?? ''} onChange={set('currencySymbol')} />
            </div>
            <div className="field">
              <label>Default tax rate %</label>
              <input type="number" min="0" step="0.01" value={form.taxRate ?? 0} onChange={set('taxRate')} />
            </div>
            <div className="field">
              <label>Invoice prefix</label>
              <input value={form.invoicePrefix ?? 'INV'} onChange={set('invoicePrefix')} placeholder="INV" />
            </div>
            <div className="field">
              <label>Low-stock threshold</label>
              <input type="number" min="0" step="1" value={form.lowStockThreshold ?? 10} onChange={set('lowStockThreshold')} />
            </div>
          </div>
        </div>

        <div className="card span-all">
          <div className="form-actions" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary">💾 Save settings</button>
          </div>
        </div>
      </form>

      {/* Data management */}
      <div className="card">
        <div className="card-head"><h3>💾 Data & backup</h3></div>
        <p className="muted small">
          Everything is stored locally in your browser (localStorage). Nothing is sent to any server.
          Currently: <strong>{customers.length}</strong> customers, <strong>{products.length}</strong> products, <strong>{bills.length}</strong> bills.
        </p>
        <div className="row-actions wrap" style={{ marginTop: 12 }}>
          <button type="button" className="btn btn-ghost" onClick={backup}>⬇ Backup (JSON)</button>
          <label className="btn btn-ghost" style={{ cursor: 'pointer' }}>
            ⬆ Restore backup
            <input type="file" accept="application/json,.json" onChange={restore} style={{ display: 'none' }} />
          </label>
          <button type="button" className="btn btn-ghost" onClick={() => setConfirmDemo(true)}>✨ Load demo data</button>
          <button type="button" className="btn btn-ghost danger" onClick={() => setConfirmReset(true)}>🗑️ Reset all data</button>
        </div>
      </div>

      {confirmDemo && (
        <ConfirmDialog
          title="Load demo data?"
          message="This replaces all current data with a sample shop, customers, products and bills."
          confirmLabel="Load demo"
          danger={false}
          onConfirm={() => { loadDemo(); toast.success('Demo data loaded'); setConfirmDemo(false);  }}
          onCancel={() => setConfirmDemo(false)}
        />
      )}

      {confirmReset && (
        <ConfirmDialog
          title="Reset all data?"
          message="This permanently deletes all customers, products, bills and settings in this browser. This cannot be undone."
          confirmLabel="Reset everything"
          onConfirm={() => { resetAll(); toast.success('All data cleared'); setConfirmReset(false);  }}
          onCancel={() => setConfirmReset(false)}
        />
      )}
    </div>
  )
}

