import React, { useState, useEffect } from 'react'
import Home from './pages/Home'
import Bookmarks from './pages/Bookmarks'
import authService from './services/authService'
import AuthModal from './components/AuthModal'

export default function App() {
  const [tab, setTab] = useState('home')
  const [user, setUser] = useState(authService.getCurrentUser())
  const [dark, setDark] = useState(localStorage.getItem('pref_dark') === '1')
  const [large, setLarge] = useState(localStorage.getItem('pref_large') === '1')

  // provider prefs shown in header
  const [preferredProvider, setPreferredProvider] = useState(localStorage.getItem('pref_provider') || 'auto')
  const [fetchMode, setFetchMode] = useState(localStorage.getItem('pref_fetchMode') || 'auto')
  const [verbosity, setVerbosity] = useState(localStorage.getItem('pref_summary_verbosity') || 'normal')

  useEffect(() => {
    // Apply theme by setting data-theme attribute on the root element
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
    if (large) document.documentElement.classList.add('large-font')
    else document.documentElement.classList.remove('large-font')
  }, [dark, large])

  useEffect(() => {
    const handler = () => setUser(authService.getCurrentUser())
    window.addEventListener('auth-changed', handler)
    return () => window.removeEventListener('auth-changed', handler)
  }, [])

  useEffect(() => {
    // keep header prefs in sync if other parts update localStorage
    const onStorage = () => {
      setPreferredProvider(localStorage.getItem('pref_provider') || 'auto')
      setFetchMode(localStorage.getItem('pref_fetchMode') || 'auto')
      setVerbosity(localStorage.getItem('pref_summary_verbosity') || 'normal')
    }
    const onPrefs = (e) => {
      try {
        const d = e && e.detail ? e.detail : {}
        if (d.provider) setPreferredProvider(d.provider)
        if (d.fetchMode) setFetchMode(d.fetchMode)
        if (d.summaryVerbosity) setVerbosity(d.summaryVerbosity)
      } catch (err) {}
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('prefs-changed', onPrefs)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('prefs-changed', onPrefs)
    }
  }, [])

  const handleLogout = () => {
    authService.logout()
    setUser(null)
    window.dispatchEvent(new CustomEvent('auth-changed'))
  }

  const onAuthChange = () => setUser(authService.getCurrentUser())

  const openSettings = () => {
    // notify Home to toggle its settings panel
    window.dispatchEvent(new CustomEvent('toggle-settings'))
  }

  return (
    <div className="app">
      <header className="header">
        <h1 className="logo">Mini News Dashboard</h1>
        <nav className="tabs">
          <button className={tab === 'home' ? 'active' : ''} onClick={() => setTab('home')}>Home</button>
          <button className={tab === 'bookmarks' ? 'active' : ''} onClick={() => setTab('bookmarks')}>My Bookmarks</button>
        </nav>
        <div className="header-controls">
          <label className="toggle">
            <input type="checkbox" checked={dark} onChange={(e) => { setDark(e.target.checked); localStorage.setItem('pref_dark', e.target.checked ? '1' : '0') }} />
            <span>Dark</span>
          </label>

          <label className="toggle">
            <input type="checkbox" checked={large} onChange={(e) => { setLarge(e.target.checked); localStorage.setItem('pref_large', e.target.checked ? '1' : '0') }} />
            <span>Large</span>
          </label>

          {/* provider indicator + quick settings */}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginRight: 6 }}>
            {/* show friendly provider label */}
            {(() => {
              const map = {
                auto: 'Auto',
                newsdata: 'NewsData',
                newsapi: 'NewsAPI',
                mediastack: 'Mediastack',
                gnews: 'GNews',
                hackernews: 'HackerNews',
              }
              const label = map[preferredProvider] || preferredProvider
              return <span className="badge provider" title={`Provider preference: ${preferredProvider}`}>{label}</span>
            })()}
            <span className="fetch-mode-pill" title={`Fetch mode: ${fetchMode}`}>{fetchMode}</span>
            {verbosity && verbosity !== 'normal' && (
              <span className="fetch-mode-pill" title={`Summary verbosity: ${verbosity}`}>{verbosity}</span>
            )}
            <button className="btn btn-secondary small" onClick={openSettings} aria-label="Open settings">Settings</button>
          </div>

          {user ? (
            <div className="user">
              <span className="muted">{user.name}</span>
              <button className="btn btn-secondary" onClick={handleLogout}>Logout</button>
            </div>
          ) : (
            <div className="auth-buttons">
              <button className="btn btn-secondary" onClick={() => { window.dispatchEvent(new CustomEvent('open-auth', { detail: { mode: 'login' } })) }}>Login</button>
              <button className="btn" onClick={() => { window.dispatchEvent(new CustomEvent('open-auth', { detail: { mode: 'signup' } })) }}>Sign up</button>
            </div>
          )}
        </div>
      </header>

      <main className="container">
        {tab === 'home' && <Home onAuthChange={onAuthChange} />}
        {tab === 'bookmarks' && <Bookmarks onAuthChange={onAuthChange} />}
      </main>

      <footer className="footer">Built with MERN (frontend first) — demo uses NewsData.io / Hacker News APIs</footer>

      <AuthModal />
    </div>
  )
}
