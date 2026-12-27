import { useEffect, useState } from 'react'
import { callApi } from './api'

// Loads a list from the API. Call `reload` after adding or deleting a record.
export function useRecords(path) {
  const [state, setState] = useState({ records: [], error: '', loading: true })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    callApi(path, { signal: controller.signal })
      .then(records => setState({ records, error: '', loading: false }))
      .catch(error => {
        if (error.name !== 'AbortError') {
          setState(old => ({ ...old, error: error.message, loading: false }))
        }
      })
    return () => controller.abort()
  }, [path, version])

  return { ...state, reload: () => setVersion(value => value + 1) }
}
