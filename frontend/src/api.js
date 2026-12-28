// Sends a request to the C# API. Throws an Error with a message for the user.
export async function callApi(path, { method = 'GET', body, signal } = {}) {
  let response
  try {
    response = await fetch(`/api/${path}`, {
      method,
      signal,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Cannot reach the C# API. Check that it is running.', { cause: error })
  }

  if (!response.ok) throw new Error(await getErrorMessage(response))
  return response.status === 204 ? null : response.json()
}

async function getErrorMessage(response) {
  if (response.status === 401) return 'Your login has ended. Log out, then log in again.'
  if (response.status === 403) return 'Only the Admin can do this.'
  if (response.status === 429) return 'Too many requests. Wait a while, then try again.'
  if (response.status === 405) {
    return 'The C# API is an older version. Stop it and start it again.'
  }

  const text = await response.text()
  if (response.status === 400 || response.status === 404) {
    try {
      const { errors, title } = JSON.parse(text)
      return errors ? Object.values(errors).flat().join(' ') : title
    } catch {
      if (text) return text
    }
  }
  return `Something went wrong (error ${response.status}). Try again.`
}
