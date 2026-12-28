import { useState } from 'react'
import Brand from './Brand'
import LoginScene from './LoginScene'

function getLoginError(response) {
  if (response.status === 401) return 'Wrong username or password.'
  if (response.status === 429) return 'Too many tries. Wait one minute, then try again.'
  if (response.status === 404) return 'The C# API is an older version. Stop it and start it again.'
  return 'Cannot log in. Check that the C# API is running.'
}

// Without HTTPS, other people on the network could read the password.
const canLogIn = window.isSecureContext

function Login({ onLogin }) {
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!canLogIn) return
    const form = new FormData(event.currentTarget)
    setSending(true)
    setError('')

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: form.get('username'),
          password: form.get('password')
        })
      })

      if (response.ok) {
        onLogin(await response.json())
        return
      }
      setError(getLoginError(response))
    } catch {
      setError('Cannot log in. Check that the C# API is running.')
    }
    setSending(false)
  }

  return (
    <main className="login-page">
      <LoginScene />
      <div className="login-side">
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

          <p className="or">or log in</p>

          <form onSubmit={handleSubmit}>
            <label>
              Username
              <input name="username" autoComplete="username" maxLength={50} required />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                maxLength={200}
                required
              />
            </label>

            {!canLogIn && (
              <p className="warning">
                Log in is off because this page is not using HTTPS. You can still plan a trip
                as a guest.
              </p>
            )}
            {error && <p role="alert" className="error">{error}</p>}

            <button type="submit" className="button secondary large" disabled={sending || !canLogIn}>
              {sending ? 'Logging in...' : 'Log in'}
            </button>
          </form>
        </div>
      </div>
    </main>
  )
}

export default Login
