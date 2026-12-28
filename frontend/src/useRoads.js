import { useEffect, useState } from 'react'
import { toArea } from './roadUtils'

// Loads the roads and their risk scores. Old data stays visible if a refresh fails.
export function useRoads(onSessionEnd) {
  const [roads, setRoads] = useState([])
  // Accident places from the news and from users
  const [places, setPlaces] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadedAt, setLoadedAt] = useState(null)
  const [refreshCount, setRefreshCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadRoads() {
      try {
        const [response, placesResponse] = await Promise.all(
          ['/api/road-risk', '/api/accident-places'].map(url =>
            fetch(url, { signal: controller.signal })
          )
        )

        if (response.status === 401) {
          onSessionEnd()
          return
        }

        if (!response.ok || !placesResponse.ok) {
          throw new Error(`API error: ${response.status}, ${placesResponse.status}`)
        }

        const newPlaces = await placesResponse.json()
        setRoads(await response.json())
        setPlaces(newPlaces.map(toArea))
        setLoadedAt(new Date())
        setError('')
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError('Cannot load road data now. Press Refresh to try again.')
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

  return { roads, places, error, loading, loadedAt, refresh }
}
