import { useEffect, useState } from 'react'
import { readKerala, readMohali, readNews, sources } from './indiaPlaces'

async function load(file, read, signal) {
  const response = await fetch(file, { signal })
  if (!response.ok) throw new Error(`Places error: ${response.status}`)
  return (await response.json()).map(read)
}

// Loads the real accident places of India. If one file is missing, the others still work.
export function useIndiaPlaces() {
  const [data, setData] = useState({ spots: [], failed: false })

  useEffect(() => {
    const controller = new AbortController()
    Promise.allSettled([
      load(sources.kerala.file, readKerala, controller.signal),
      load(sources.mohali.file, readMohali, controller.signal),
      load(sources.news.file, readNews, controller.signal)
    ]).then(results => {
      if (controller.signal.aborted) return
      setData({
        spots: results.flatMap(({ value }) => value ?? []),
        failed: results.some(({ status }) => status === 'rejected')
      })
    })
    return () => controller.abort()
  }, [])

  return data
}
