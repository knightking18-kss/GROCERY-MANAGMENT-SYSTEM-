import { useState } from 'react'
import { CATEGORIES } from '../data/seed'

const EMPTY = {
  name: '', sku: '', category: 'Staples', unit: 'pcs', price: '', cost: '', stock: '', lowStock: '', isAccessory: false,
}

export function validateProduct(values) {
  const errors = {}
  if (!values.name || !values.name.trim()) errors.name = 'Product name is required'
  const price = Number(values.price)
  if (values.price === '' || values.price == null || Number.isNaN(price) || price < 0) errors.price = 'Enter a valid price (≥ 0)'
  const stock = Number(values.stock)
  if (values.stock === '' || values.stock == null || Number.isNaN(stock) || stock < 0) errors.stock = 'Enter valid stock (≥ 0)'
  if (values.cost !== '' && values.cost != null && (Number.isNaN(Number(values.cost)) || Number(values.cost) < 0)) errors.cost = 'Enter valid cost (≥ 0)'
  if (values.lowStock !== '' && values.lowStock != null && (Number.isNaN(Number(values.lowStock)) || Number(values.lowStock) < 0)) errors.lowStock = 'Enter valid threshold (≥ 0)'
  return errors
}

export default function ProductForm({ initial = null, onSubmit, onCancel, submitLabel, lowStockDefault = 10 }) {
  const [values, setValues] = useState({
    ...EMPTY,
    lowStock: lowStockDefault,
    ...(initial
      ? {
          ...initial,
          price: initial.price ?? '',
          cost: initial.cost ?? '',
          stock: initial.stock ?? '',
          lowStock: initial.lowStock ?? lowStockDefault,
          isAccessory: initial.isAccessory ?? false,
        }
      : {}),
  })
  const [errors, setErrors] = useState({})
  const [touched, setTouched] = useState(false)

  const set = (key) => (e) => {
    const v = e.target.value
    setValues((s) => ({ ...s, [key]: v }))
    if (touched) setErrors(validateProduct({ ...values, [key]: v }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    setTouched(true)
    const errs = validateProduct(values)
    setErrors(errs)
    if (Object.keys(errs).length > 0) return
    onSubmit({
      name: values.name.trim(),
      sku: (values.sku || '').trim(),
      category: values.category || 'Other',
      unit: (values.unit || 'pcs').trim(),
      price: Number(values.price) || 0,
      cost: values.cost === '' || values.cost == null ? 0 : Number(values.cost) || 0,
      stock: Number(values.stock) || 0,
      lowStock: values.lowStock === '' || values.lowStock == null ? lowStockDefault : Number(values.lowStock) || 0,
      isAccessory: !!values.isAccessory,
    })
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit} noValidate>
      <div className="field span-2">
        <label>Product name <span className="req">*</span></label>
        <input value={values.name} onChange={set('name')} placeholder="e.g. Basmati Rice" autoFocus />
        {errors.name && <span className="field-error">{errors.name}</span>}
      </div>

      <div className="field">
        <label>SKU / code</label>
        <input value={values.sku} onChange={set('sku')} placeholder="STP-RICE-5" />
      </div>

      <div className="field">
        <label>Category</label>
        <input list="category-options" value={values.category} onChange={set('category')} placeholder="Staples" />
        <datalist id="category-options">
          {CATEGORIES.map((c) => <option key={c} value={c} />)}
        </datalist>
      </div>

      <div className="field">
        <label>Unit</label>
        <input value={values.unit} onChange={set('unit')} placeholder="kg, pcs, ltr, pack…" list="unit-options" />
        <datalist id="unit-options">
          {['kg', 'g', 'ltr', 'ml', 'pcs', 'pack', 'dozen', 'bunch', 'box', 'bottle', 'tube', 'roll'].map((u) => (
            <option key={u} value={u} />
          ))}
        </datalist>
      </div>

      <div className="field">
        <label>Sale price <span className="req">*</span></label>
        <input type="number" min="0" step="0.01" value={values.price} onChange={set('price')} placeholder="0.00" />
        {errors.price && <span className="field-error">{errors.price}</span>}
      </div>

      <div className="field">
        <label>Cost price</label>
        <input type="number" min="0" step="0.01" value={values.cost} onChange={set('cost')} placeholder="0.00" />
        {errors.cost && <span className="field-error">{errors.cost}</span>}
      </div>

      <div className="field">
        <label>Stock quantity <span className="req">*</span></label>
        <input type="number" min="0" step="1" value={values.stock} onChange={set('stock')} placeholder="0" />
        {errors.stock && <span className="field-error">{errors.stock}</span>}
      </div>

      <div className="field">
        <label>Low-stock alert at</label>
        <input type="number" min="0" step="1" value={values.lowStock} onChange={set('lowStock')} placeholder={String(lowStockDefault)} />
        {errors.lowStock && <span className="field-error">{errors.lowStock}</span>}
      </div>

      <label className="checkbox span-2" style={{ marginTop: 2 }}>
        <input
          type="checkbox"
          checked={!!values.isAccessory}
          onChange={(e) => setValues((s) => ({ ...s, isAccessory: e.target.checked }))}
        />
        🎁 Accessory item — can be added as an extra on any bill item
      </label>

      <div className="form-actions span-2">
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="btn btn-primary">{submitLabel || (initial ? 'Save changes' : 'Add product')}</button>
      </div>
    </form>
  )
}
