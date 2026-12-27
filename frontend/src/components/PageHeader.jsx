import Brand from './Brand'

function PageHeader({ user, onLogout, roadData }) {
  const { loadedAt, loading, refresh } = roadData

  return (
    <header className="page-header">
      <Brand />
      <div className="refresh">
        {loadedAt && (
          <small>Loaded at {loadedAt.toLocaleTimeString('en-IN', { timeStyle: 'short' })}</small>
        )}
        <button type="button" className="button secondary" onClick={refresh} disabled={loading}>
          {loading ? 'Loading...' : 'Refresh'}
        </button>
        <span className="user">{user.username}</span>
        <button type="button" className="button secondary" onClick={onLogout}>Log out</button>
      </div>
    </header>
  )
}

export default PageHeader
