import { useState } from 'react'
import Brand from './Brand'
import LoginScene from './LoginScene'

async function getLoginError(response) {
  // The API explains what is wrong with a new username or password
  if (response.status === 409) return response.text()
  if (response.status === 400) {
    const result = await response.json().catch(() => null)
    return Object.values(result?.errors ?? {}).flat().join(' ') || 'Check what you entered.'
  }
  if (response.status === 401) return 'Wrong username or password.'
  if (response.status === 429) return 'Too many tries. Wait a while, then try again.'
  if (response.status === 404) return 'The C# API is an older version. Stop it and start it again.'
  return 'The site has a problem now. Try again in a minute.'
}

// Without HTTPS, other people on the network could read the password.
const canLogIn = window.isSecureContext

function Login({ onLogin }) {
  const [creating, setCreating] = useState(false)
  // True after the right password, when the account also needs a code
  const [needsCode, setNeedsCode] = useState(false)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!canLogIn) return
    const form = new FormData(event.currentTarget)
    if (creating && form.get('password') !== form.get('repeat')) {
      setError('The two passwords are different.')
      return
    }
    setSending(true)
    setError('')

    try {
      const response = await fetch(`/api/auth/${creating ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: form.get('username'),
          password: form.get('password'),
          code: form.get('code') || undefined
        })
      })

      if (response.ok) {
        const result = await response.json()
        if (!result.needsCode) {
          onLogin(result)
          return
        }
        setNeedsCode(true)
        setSending(false)
        return
      }
      setError(
        needsCode && response.status === 401
          ? 'Wrong code or password. Wait for the next code, then try again.'
          : await getLoginError(response)
      )
    } catch {
      setError('Cannot reach the site. Check your connection, then try again.')
    }
    setSending(false)
  }

  return (
    <main className="login-page">
      <LoginScene />
      <div className="login-card">
        <Brand />
        <p>See accident-prone roads before you drive through them.</p>

        <button
          type="button"
          className="button large"
          onClick={() => onLogin({ username: 'Guest', role: 'Guest' })}
        >
          Plan a trip as a guest
        </button>

        <p className="or">{creating ? 'or create an account' : 'or log in'}</p>

        <form onSubmit={handleSubmit}>
          <label>
            Username
            <input name="username" autoComplete="username" maxLength={creating ? 30 : 50} required />
            {creating && (
              <small>3 to 30 letters, numbers or underscores. Do not use your full name.</small>
            )}
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={creating ? 'new-password' : 'current-password'}
              minLength={creating ? 10 : undefined}
              maxLength={200}
              required
            />
            {creating && <small>At least 10 characters. Use one that you use nowhere else.</small>}
          </label>
          {creating && (
            <label>
              Repeat password
              <input
                name="repeat"
                type="password"
                autoComplete="new-password"
                maxLength={200}
                required
              />
              <small>A forgotten password cannot be reset yet, so save it.</small>
            </label>
          )}

          {needsCode && !creating && (
            <label>
              6-digit code from your authenticator app
              <input
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                title="The 6 digits from your authenticator app"
                maxLength={6}
                autoFocus
                required
              />
            </label>
          )}

          {!canLogIn && (
            <p className="warning">
              Accounts are off because this page is not using HTTPS. You can still plan a trip
              as a guest.
            </p>
          )}
          {error && <p role="alert" className="error">{error}</p>}

          <button type="submit" className="button secondary large" disabled={sending || !canLogIn}>
            {sending ? 'Please wait...' : creating ? 'Create account' : 'Log in'}
          </button>
        </form>

        <button
          type="button"
          className="button text"
          onClick={() => {
            setCreating(!creating)
            setNeedsCode(false)
            setError('')
          }}
        >
          {creating ? 'I already have an account' : 'New here? Create an account'}
        </button>
      </div>
    </main>
  )
}

export default Login
