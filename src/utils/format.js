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

// ---- number to words (for invoice "amount in words") ----
const ONES = [
  'Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
]
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function under1000(n) {
  const parts = []
  const hundreds = Math.floor(n / 100)
  const rest = n % 100
  if (hundreds) parts.push(`${ONES[hundreds]} Hundred`)
  if (rest) {
    if (rest < 20) parts.push(ONES[rest])
    else {
      const t = Math.floor(rest / 10)
      const o = rest % 10
      parts.push(o ? `${TENS[t]}-${ONES[o]}` : TENS[t])
    }
  }
  return parts.join(' ')
}

// International scale (thousand / million / billion).
const SCALES = [
  { value: 1_000_000_000, label: 'Billion' },
  { value: 1_000_000, label: 'Million' },
  { value: 1_000, label: 'Thousand' },
]

export function numberToWords(value) {
  const n = Math.floor(Math.abs(num(value)))
  if (n === 0) return 'Zero'
  let remaining = n
  const parts = []
  for (const { value: scale, label } of SCALES) {
    if (remaining >= scale) {
      const count = Math.floor(remaining / scale)
      parts.push(`${under1000(count)} ${label}`)
      remaining %= scale
    }
  }
  if (remaining) parts.push(under1000(remaining))
  return parts.join(' ')
}

// Full "amount in words" string for an invoice, e.g. "One Thousand Two Hundred Thirty-Four and 50/100 Only".
export function amountInWords(value, { currency = '', minor = '' } = {}) {
  const v = num(value)
  const negative = v < 0
  const abs = Math.abs(v)
  const whole = Math.floor(abs + 1e-9)
  const cents = Math.round((abs - whole) * 100)
  let words = numberToWords(whole)
  if (cents) words += ` and ${cents}/100`
  if (currency) words = `${currency} ${words}`
  if (minor && !cents) { /* keep simple */ }
  words += ' Only'
  return negative ? `Minus ${words}` : words
}
