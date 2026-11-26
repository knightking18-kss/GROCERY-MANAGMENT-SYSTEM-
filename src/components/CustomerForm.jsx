import { useState } from 'react'

const EMPTY = {
  name: '', phone: '', email: '', address: '', city: '', state: '', pincode: '', gstin: '', notes: '',
}

export function validateCustomer(values, existing = [], selfId = null) {
  const errors = {}
  if (!values.name || !values.name.trim()) errors.name = 'Name is required'
  else if (values.name.trim().length < 2) errors.name = 'Name must be at least 2 characters'

  if (values.phone) {
    const digits = values.phone.replace(/[\s\-()]/g, '')
    if (!/^\+?\d{7,15}$/.test(digits)) errors.phone = 'Enter a valid phone number (7–15 digits)'
  }
  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = 'Enter a valid email address'
  }
  if (values.pincode && !/^\d{4,10}$/.test(values.pincode.trim())) {
    errors.pincode = 'Enter a valid pincode / ZIP'
  }
  // duplicate phone guard (non-blocking warning surfaced by caller if desired)
  if (values.phone) {
    const digits = values.phone.replace(/[\s\-()]/g, '')
    const clash = existing.find(
      (c) => c.id !== selfId && c.phone && c.phone.replace(/[\s\-()]/g, '') === digits,
    )
    if (clash) errors.phone = `Phone already used by "${clash.name}"`
  }
  return errors
}

export default function CustomerForm({ initial = null, existing = [], onSubmit, onCancel, submitLabel }) {
  const [values, setValues] = useState({ ...EMPTY, ...(initial || {}) })
  const [errors, setErrors] = useState({})
  const [touched, setTouched] = useState(false)

  const set = (key) => (e) => {
    const v = e.target.value
    setValues((s) => ({ ...s, [key]: v }))
    if (touched) setErrors(validateCustomer({ ...values, [key]: v }, existing, initial?.id))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    setTouched(true)
    const errs = validateCustomer(values, existing, initial?.id)
    setErrors(errs)
    if (Object.keys(errs).length > 0) return
    onSubmit({
      name: values.name.trim(),
      phone: values.phone.trim(),
      email: values.email.trim(),
      address: values.address.trim(),
      city: values.city.trim(),
      state: values.state.trim(),
      pincode: values.pincode.trim(),
      gstin: values.gstin.trim().toUpperCase(),
      notes: values.notes.trim(),
    })
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit} noValidate>
      <div className="field span-2">
        <label>Full name <span className="req">*</span></label>
        <input value={values.name} onChange={set('name')} placeholder="e.g. Ananya Sharma" autoFocus />
        {errors.name && <span className="field-error">{errors.name}</span>}
      </div>

      <div className="field">
        <label>Phone</label>
        <input value={values.phone} onChange={set('phone')} placeholder="+91 98xxx xxxxx" inputMode="tel" />
        {errors.phone && <span className="field-error">{errors.phone}</span>}
      </div>

      <div className="field">
        <label>Email</label>
        <input value={values.email} onChange={set('email')} placeholder="name@example.com" inputMode="email" />
        {errors.email && <span className="field-error">{errors.email}</span>}
      </div>

      <div className="field span-2">
        <label>Address</label>
        <input value={values.address} onChange={set('address')} placeholder="House / street / area" />
      </div>

      <div className="field">
        <label>City</label>
        <input value={values.city} onChange={set('city')} />
      </div>

      <div className="field">
        <label>State</label>
        <input value={values.state} onChange={set('state')} />
      </div>

      <div className="field">
        <label>Pincode / ZIP</label>
        <input value={values.pincode} onChange={set('pincode')} inputMode="numeric" />
        {errors.pincode && <span className="field-error">{errors.pincode}</span>}
      </div>

      <div className="field">
        <label>GSTIN <span className="muted">(optional)</span></label>
        <input value={values.gstin} onChange={set('gstin')} placeholder="Tax id" style={{ textTransform: 'uppercase' }} />
      </div>

      <div className="field span-2">
        <label>Notes</label>
        <textarea value={values.notes} onChange={set('notes')} rows={2} placeholder="Any preferences, reminders…" />
      </div>

      <div className="form-actions span-2">
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="btn btn-primary">{submitLabel || (initial ? 'Save changes' : 'Add customer')}</button>
      </div>
    </form>
  )
}
