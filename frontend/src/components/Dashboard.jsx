import { useState } from 'react'
import ExperimentalMl from './admin/ExperimentalMl'
import Overview from './admin/Overview'
import RecordsAdmin from './admin/RecordsAdmin'
import RoadsAdmin from './admin/RoadsAdmin'
import PageHeader from './PageHeader'
import { useRoads } from '../useRoads'

const pages = ['Overview', 'Roads', 'Traffic', 'Accidents', 'Experimental ML']

function Dashboard({ user, onLogout, onSessionEnd }) {
  const roadData = useRoads(onSessionEnd)
  const [page, setPage] = useState('Overview')
  const { roads, loading, error, refresh } = roadData

  return (
    <main className="dashboard">
      <PageHeader
        title="Traffic Risk Dashboard"
        subtitle="Road conditions and rule-based risk scores"
        user={user}
        onLogout={onLogout}
        roadData={roadData}
      />

      <nav className="tabs" aria-label="Admin pages">
        {pages.map(name => (
          <button
            key={name}
            type="button"
            aria-current={name === page ? 'page' : undefined}
            onClick={() => setPage(name)}
          >
            {name}
          </button>
        ))}
      </nav>

      {error && <p role="alert" className="error">{error}</p>}

      {page === 'Overview' && <Overview roads={roads} loading={loading} error={error} />}
      {page === 'Roads' && <RoadsAdmin onChanged={refresh} />}
      {page === 'Traffic' && (
        <RecordsAdmin key="traffic" kindName="traffic" onChanged={refresh} />
      )}
      {page === 'Accidents' && (
        <RecordsAdmin key="accidents" kindName="accidents" onChanged={refresh} />
      )}
      {page === 'Experimental ML' && <ExperimentalMl />}
    </main>
  )
}

export default Dashboard
