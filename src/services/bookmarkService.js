// Bookmark service that uses localStorage for now (frontend-first).
// Stores bookmarks per-user if logged in (uses authService)
// Switch to backend-backed bookmarks when server is available. Uses authService.getToken() to attach Authorization header.

import authService from './authService'

const KEY_PREFIX = 'news_dashboard_bookmarks_v1'
const API_ROOT = import.meta.env.VITE_API_ROOT || 'http://localhost:4000'

function keyForUser() {
  const user = authService.getCurrentUser()
  return user ? `${KEY_PREFIX}::user::${user.id}` : `${KEY_PREFIX}::guest`
}

function readLocal() {
  try {
    const raw = localStorage.getItem(keyForUser())
    return raw ? JSON.parse(raw) : []
  } catch (e) {
    console.error('Failed to read bookmarks', e)
    return []
  }
}

function writeLocal(list) {
  localStorage.setItem(keyForUser(), JSON.stringify(list))
}

async function getAll() {
  const token = authService.getToken()
  if (!token) return readLocal()
  try {
    const res = await fetch(`${API_ROOT}/api/bookmarks`, { headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) throw new Error('Failed to fetch')
    const data = await res.json()
    return data.bookmarks || []
  } catch (e) {
    console.warn('Backend bookmarks unavailable, falling back to localStorage')
    return readLocal()
  }
}

async function save(b) {
  const token = authService.getToken()
  if (!token) {
    // local save
    const list = readLocal()
    const exists = list.find((x) => x.url && b.url && x.url === b.url)
    if (exists) return exists
    const item = { id: Date.now().toString(), notes: b.notes || '', ...b }
    list.unshift(item)
    writeLocal(list)
    return item
  }

  try {
    const res = await fetch(`${API_ROOT}/api/bookmarks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(b),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Save failed')
    return data.bookmark
  } catch (e) {
    console.warn('Save to backend failed, saving locally', e)
    // fallback to local
    const list = readLocal()
    const exists = list.find((x) => x.url && b.url && x.url === b.url)
    if (exists) return exists
    const item = { id: Date.now().toString(), notes: b.notes || '', ...b }
    list.unshift(item)
    writeLocal(list)
    return item
  }
}

async function remove(by) {
  const token = authService.getToken()
  const list = readLocal()
  const url = typeof by === 'string' ? by : by.url || by.title || by.id

  // If token and by looks like an id, try backend delete
  if (token && by && typeof by === 'object' && by.id) {
    try {
      const res = await fetch(`${API_ROOT}/api/bookmarks/${by.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
      if (!res.ok) throw new Error('Delete failed')
      return true
    } catch (e) {
      console.warn('Backend delete failed, falling back to local remove')
    }
  }

  const filtered = list.filter((x) => x.url !== url && x.title !== url && x.id !== url)
  writeLocal(filtered)
  return true
}

async function updateNotes(id, notes) {
  const token = authService.getToken()
  if (!token) {
    const list = readLocal()
    const idx = list.findIndex((x) => x.id === id)
    if (idx === -1) throw new Error('Not found')
    list[idx].notes = notes
    writeLocal(list)
    return list[idx]
  }

  try {
    const res = await fetch(`${API_ROOT}/api/bookmarks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ notes }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Update failed')
    return data.bookmark
  } catch (e) {
    console.warn('Backend update failed, updating locally')
    const list = readLocal()
    const idx = list.findIndex((x) => x.id === id)
    if (idx === -1) throw new Error('Not found')
    list[idx].notes = notes
    writeLocal(list)
    return list[idx]
  }
}

export default { getAll, save, remove, updateNotes }
