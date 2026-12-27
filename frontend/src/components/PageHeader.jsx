function PageHeader({ title, subtitle, user, onLogout, roadData }) {
  const { loadedAt, loading, refresh } = roadData

  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <div className="refresh">
        {loadedAt && (
          <small>Loaded at {loadedAt.toLocaleTimeString('en-IN')}</small>
        )}
        <button type="button" className="button" onClick={refresh} disabled={loading}>
          {loading ? 'Loading...' : 'Refresh'}
        </button>
        <span>{user.role === 'Guest' ? 'Guest' : `${user.username} (${user.role})`}</span>
        <button type="button" className="button secondary" onClick={onLogout}>
          {user.role === 'Guest' ? 'Log in' : 'Log out'}
        </button>
      </div>
    </header>
  )
}

export default PageHeader
