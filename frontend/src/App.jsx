import { useCallback, useEffect, useState } from 'react'
import Dashboard from './components/Dashboard'
import Login from './components/Login'
import TripPlanner from './components/TripPlanner'
import './App.css'

function App() {
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)

  // After a page reload, ask the API whether this browser is still logged in.
  useEffect(() => {
    fetch('/api/auth/me')
      .then(response => (response.ok ? response.json() : null))
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setChecking(false))
  }, [])

  const endSession = useCallback(() => setUser(null), [])

  async function logout() {
    if (user.role === 'Guest') {
      endSession()
      return
    }

    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' })
      if (response.ok) {
        endSession()
        return
      }
    } catch {
      // Handled below, together with an error reply.
    }
    window.alert('Could not log out. Check that the C# API is running.')
  }

  if (checking) return <p className="dashboard">Loading...</p>
  if (!user) return <Login onLogin={setUser} />

  const Screen = user.role === 'Admin' ? Dashboard : TripPlanner
  return <Screen user={user} onLogout={logout} onSessionEnd={endSession} onUserChange={setUser} />
}

export default App
