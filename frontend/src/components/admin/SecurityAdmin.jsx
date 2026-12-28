import { useState } from 'react'
import { callApi } from '../../api'

const codeField = {
  inputMode: 'numeric',
  autoComplete: 'one-time-code',
  pattern: '[0-9]{6}',
  maxLength: 6,
  title: 'The 6 digits from your authenticator app',
  required: true
}

// Sends one form to the API and shows the answer.
function useAction(onDone) {
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)

  async function run(event, path, method, body, success) {
    event.preventDefault()
    const form = event.currentTarget
    setBusy(true)
    setMessage(null)
    try {
      const user = await callApi(path, { method, body: { ...Object.fromEntries(new FormData(form)), ...body } })
      form.reset()
      setMessage({ text: success })
      onDone(user)
    } catch (error) {
      setMessage({ text: error.message, bad: true })
    }
    setBusy(false)
  }

  return { run, busy, message }
}

function Message({ message }) {
  return (
    message && (
      <p role="alert" className={message.bad ? 'error' : 'success'}>{message.text}</p>
    )
  )
}

function SecondStep({ user, onUserChange }) {
  const [key, setKey] = useState(null)
  const [error, setError] = useState('')
  const { run, busy, message } = useAction(updated => {
    setKey(null)
    onUserChange(updated)
  })
  const on = user.secondStep
  const appLink =
    key &&
    `otpauth://totp/Traffic%20Risk:${encodeURIComponent(user.username)}?secret=${key}&issuer=Traffic%20Risk`

  async function start() {
    setError('')
    try {
      setKey((await callApi('auth/second-step/key', { method: 'POST' })).key)
    } catch (startError) {
      setError(startError.message)
    }
  }

  return (
    <section className="panel">
      <h2>Second login step: {on ? 'on' : 'off'}</h2>
      <p>
        With this on, a stolen password is not enough to log in. You also need a 6-digit code
        from an authenticator app on your phone, such as Google Authenticator.
      </p>
      <Message message={message} />
      {error && <p role="alert" className="error">{error}</p>}

      {!on && !key && (
        <button type="button" className="button" onClick={start}>Turn on</button>
      )}

      {(on || key) && (
        <form
          onSubmit={event =>
            on
              ? run(event, 'auth/second-step', 'DELETE', {}, 'The second step is off.')
              : run(event, 'auth/second-step', 'POST', { key }, 'The second step is on. Your next login asks for a code.')
          }
        >
          {!on && (
            <ol>
              <li>Install an authenticator app on your phone.</li>
              <li>
                In the app, choose to enter a setup key. Type this key, and choose
                &quot;time based&quot;:
                <br />
                <code className="setup-key">{key.match(/.{4}/g).join(' ')}</code>
                <br />
                If you are reading this on that phone, <a href={appLink}>open the app with the key</a>.
              </li>
              <li>Enter your password and the 6 digits that the app shows.</li>
            </ol>
          )}
          {!on && <p className="hint">Never share this key or a picture of it.</p>}
          <div className="fields">
            <label>
              Current password
              <input name="password" type="password" autoComplete="current-password" maxLength={200} required />
            </label>
            <label>
              6-digit code
              <input name="code" {...codeField} />
            </label>
          </div>
          <div className="actions">
            <button type="submit" className={on ? 'button danger' : 'button'} disabled={busy}>
              {on ? 'Turn off' : 'Turn on'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}

function PasswordForm({ onUserChange }) {
  const { run, busy, message } = useAction(onUserChange)

  return (
    <form
      className="panel"
      onSubmit={event =>
        run(event, 'auth/password', 'POST', {}, 'Your password is changed. Every other device is logged out.')
      }
    >
      <h2>Change your password</h2>
      <div className="fields">
        <label>
          Current password
          <input name="password" type="password" autoComplete="current-password" maxLength={200} required />
        </label>
        <label>
          New password (at least 10 characters)
          <input name="newPassword" type="password" autoComplete="new-password" minLength={10} maxLength={200} required />
        </label>
      </div>
      <div className="actions">
        <button type="submit" className="button" disabled={busy}>Change password</button>
      </div>
      <Message message={message} />
    </form>
  )
}

function SecurityAdmin({ user, onUserChange }) {
  return (
    <>
      <SecondStep user={user} onUserChange={onUserChange} />
      <PasswordForm onUserChange={onUserChange} />
    </>
  )
}

export default SecurityAdmin
