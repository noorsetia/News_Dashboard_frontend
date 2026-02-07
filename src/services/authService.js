// Switch to backend-backed auth when server is available. Store token in localStorage under KEY_SESSION.

const API_ROOT = import.meta.env.VITE_API_ROOT || 'https://news-dashboard-backend-f4uf.onrender.com'
const KEY_USERS = 'news_dashboard_users_v1' // kept for guest/local fallback (not used when backend present)
const KEY_SESSION = 'news_dashboard_session_v1'

function readUsers() {
  try {
    const raw = localStorage.getItem(KEY_USERS)
    return raw ? JSON.parse(raw) : []
  } catch (e) {
    return []
  }
}
function writeUsers(list) {
  localStorage.setItem(KEY_USERS, JSON.stringify(list))
}

async function signup({ name, email, password }) {
  // prefer backend
  try {
    const res = await fetch(`${API_ROOT}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Signup failed')
    const { token, user } = data
    localStorage.setItem(KEY_SESSION, JSON.stringify({ token, user }))
    return { token, user }
  } catch (e) {
    // fallback to client-side simple signup if backend not available
    const users = readUsers()
    if (users.find((u) => u.email === email)) throw new Error('User exists')
    const passwordHash = btoa(password)
    const user = { id: Date.now().toString(), name, email, passwordHash }
    users.push(user)
    writeUsers(users)
    const token = `fake-jwt.${btoa(email)}`
    localStorage.setItem(KEY_SESSION, JSON.stringify({ token, user }))
    return { token, user }
  }
}

async function login({ email, password }) {
  try {
    const res = await fetch(`${API_ROOT}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Login failed')
    const { token, user } = data
    localStorage.setItem(KEY_SESSION, JSON.stringify({ token, user }))
    return { token, user }
  } catch (e) {
    // fallback to local mode
    const users = readUsers()
    const passwordHash = btoa(password)
    const user = users.find((u) => u.email === email && u.passwordHash === passwordHash)
    if (!user) throw new Error('Invalid credentials')
    const token = `fake-jwt.${btoa(email)}`
    localStorage.setItem(KEY_SESSION, JSON.stringify({ token, user }))
    return { token, user }
  }
}

function logout() {
  localStorage.removeItem(KEY_SESSION)
}

function getSession() {
  try {
    const raw = localStorage.getItem(KEY_SESSION)
    return raw ? JSON.parse(raw) : null
  } catch (e) {
    return null
  }
}

function getCurrentUser() {
  const s = getSession()
  return s ? s.user : null
}

function getToken() {
  const s = getSession()
  return s ? s.token : null
}

export default { signup, login, logout, getSession, getCurrentUser, getToken }
