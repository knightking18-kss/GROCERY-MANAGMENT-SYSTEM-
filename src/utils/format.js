// Formatting helpers (currency, dates, numbers) and small utilities.

export function round2(n) {
  const v = Number(n)
  if (!Number.isFinite(v)) return 0
  return Math.round((v + Number.EPSILON) * 100) / 100
}

export function num(n) {
  const v = Number(n)
  return Number.isFinite(v) ? v : 0
}

// Unique id (no external deps).
export function uid() {
  return (
    Math.random().toString(36).slice(2, 9) +
    Date.now().toString(36).slice(-5)
  )
}

export function money(n, symbol = '₹') {
  const v = num(n)
  const abs = Math.abs(v).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${v < 0 ? '-' : ''}${symbol}${abs}`
}

export function qty(n) {
  const v = num(n)
  return Number.isInteger(v) ? String(v) : v.toFixed(2)
}

export function todayISO() {
  const d = new Date()
  return isoDate(d)
}

export function isoDate(d) {
  const dt = d instanceof Date ? d : new Date(d)
  const y = dt.getFullYear()
  const m = String(dt.getMonth() + 1).padStart(2, '0')
  const day = String(dt.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
}

export function formatDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function shortDay(iso) {
  if (!iso) return ''
  const d = new Date(String(iso).length === 10 ? iso + 'T00:00:00' : iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short' })
}

export function daysAgoISO(n) {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return isoDate(d)
}

// Build an array of the last n days (oldest first) as ISO date strings.
export function lastNDays(n) {
  const out = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    out.push(isoDate(d))
  }
  return out
}

export function initials(name) {
  if (!name) return '?'
  const parts = String(name).trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}
