import { useEffect, useState } from 'react'

// Loads the roads and their risk scores. Old data stays visible if a refresh fails.
export function useRoads(onSessionEnd) {
  const [roads, setRoads] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadedAt, setLoadedAt] = useState(null)
  const [refreshCount, setRefreshCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadRoads() {
      try {
        const response = await fetch('/api/road-risk', {
          signal: controller.signal
        })

        if (response.status === 401) {
          onSessionEnd()
          return
        }

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`)
        }

        setRoads(await response.json())
        setLoadedAt(new Date())
        setError('')
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError('Cannot load road data. Check that the C# API is running, then press Refresh.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadRoads()
    return () => controller.abort()
  }, [refreshCount, onSessionEnd])

  function refresh() {
    setLoading(true)
    setRefreshCount(count => count + 1)
  }

  return { roads, error, loading, loadedAt, refresh }
}
