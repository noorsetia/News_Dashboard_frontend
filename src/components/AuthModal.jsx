import React, { useEffect, useState, useRef } from 'react'
import authService from '../services/authService'

export default function AuthModal() {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const initialFocusRef = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      const m = (e && e.detail && e.detail.mode) || 'login'
      setMode(m)
      setOpen(true)
    }
    window.addEventListener('open-auth', handler)
    return () => window.removeEventListener('open-auth', handler)
  }, [])

  useEffect(() => {
    if (open && initialFocusRef.current) initialFocusRef.current.focus()
  }, [open])

  const close = () => {
    if (loading) return
    setOpen(false)
    setName('')
    setEmail('')
    setPassword('')
    setError(null)
    setLoading(false)
    setSuccess(false)
    setShowPassword(false)
  }

  function validateEmail(e) {
    return /\S+@\S+\.\S+/.test(e)
  }

  function passwordStrength(pw) {
    let score = 0
    if (pw.length >= 8) score += 1
    if (/[A-Z]/.test(pw)) score += 1
    if (/[0-9]/.test(pw)) score += 1
    if (/[^A-Za-z0-9]/.test(pw)) score += 1
    const labels = ['Very weak', 'Weak', 'Okay', 'Good', 'Strong']
    return { score, label: labels[score] || 'Very weak' }
  }

  const submit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!validateEmail(email)) return setError('Please enter a valid email address')
    if (password.length < 6) return setError('Password must be at least 6 characters')

    setLoading(true)
    try {
      if (mode === 'signup') {
        await authService.signup({ name, email, password })
      } else {
        await authService.login({ email, password })
      }
      window.dispatchEvent(new CustomEvent('auth-changed'))
      setSuccess(true)
      // brief success feedback before closing
      setTimeout(() => {
        close()
      }, 700)
    } catch (err) {
      setError(err.message || 'Failed')
      setLoading(false)
    }
  }

  if (!open) return null
  const { score, label } = passwordStrength(password)
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <div className="modal" role="document">
        <h3 id="auth-title">{mode === 'signup' ? 'Create account' : 'Login'}</h3>
        {error && <div className="error" role="alert">{error}</div>}
        {success && <div className="success">Successfully {mode === 'signup' ? 'signed up' : 'logged in'} ✓</div>}
        <form onSubmit={submit} className="auth-form" aria-live="polite">
          {mode === 'signup' && (
            <input
              ref={initialFocusRef}
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              aria-label="Full name"
            />
          )}

          {mode !== 'signup' && (
            <input
              ref={initialFocusRef}
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              aria-label="Email"
            />
          )}

          {mode === 'signup' && (
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              aria-label="Email"
            />
          )}

          <div style={{ position: 'relative' }}>
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              aria-label="Password"
              minLength={6}
            />
            <button
              type="button"
              className="btn btn-toggle-pw"
              onClick={() => setShowPassword((s) => !s)}
              aria-pressed={showPassword}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>

          {/* Password strength (signup only) */}
          {mode === 'signup' && (
            <div className="pw-strength" aria-hidden={false}>
              <div className="pw-bar">
                {[0,1,2,3].map((i) => (
                  <div key={i} className={`pw-seg ${i < score ? 'active' : ''}`} />
                ))}
              </div>
              <div className="pw-label small muted">{label}</div>
            </div>
          )}

          <div className="modal-actions">
            <button className="btn" type="submit" disabled={loading}>{loading ? <span className="spinner" aria-hidden/> : (mode === 'signup' ? 'Sign up' : 'Login')}</button>
            <button type="button" className="btn btn-secondary" onClick={close} disabled={loading}>Cancel</button>
          </div>
        </form>

        <div className="muted small" style={{marginTop:8}}>
          {mode === 'signup' ? (
            <span>Already have an account? <button className="btn btn-link" onClick={() => { setMode('login'); setError(null) }}>Login</button></span>
          ) : (
            <span>Don't have an account? <button className="btn btn-link" onClick={() => { setMode('signup'); setError(null) }}>Sign up</button></span>
          )}
        </div>

        <div style={{borderTop:'1px solid rgba(0,0,0,0.04)',marginTop:12,paddingTop:10,display:'flex',gap:8,alignItems:'center',justifyContent:'space-between'}}>
          <div className="muted small">Or continue with</div>
          <div style={{display:'flex',gap:8}}>
            <button className="btn btn-social" title="Not wired to backend" aria-disabled>GitHub</button>
            <button className="btn btn-social" title="Not wired to backend" aria-disabled>Google</button>
          </div>
        </div>

      </div>
    </div>
  )
}
