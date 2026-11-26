// Tiny localStorage wrapper. The app is offline-first: all data lives in the browser.
const KEY = 'grocerymart.db.v1'

function store() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}

export function loadDb() {
  const s = store()
  if (!s) return null
  try {
    const raw = s.getItem(KEY)
    return raw ? JSON.parse(raw) : null
  } catch (err) {
    console.error('Failed to read saved data, starting fresh.', err)
    return null
  }
}

export function saveDb(db) {
  const s = store()
  if (!s) return
  try {
    s.setItem(KEY, JSON.stringify(db))
  } catch (err) {
    console.error('Failed to persist data.', err)
  }
}

export function clearDb() {
  const s = store()
  if (!s) return
  try {
    s.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

export function exportBackup(db) {
  return JSON.stringify(db, null, 2)
}
