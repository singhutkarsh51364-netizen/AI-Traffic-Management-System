import { useState } from 'react'
import ExperimentalMl from './admin/ExperimentalMl'
import Overview from './admin/Overview'
import RecordsAdmin from './admin/RecordsAdmin'
import ReportsAdmin from './admin/ReportsAdmin'
import RoadsAdmin from './admin/RoadsAdmin'
import SecurityAdmin from './admin/SecurityAdmin'
import PageHeader from './PageHeader'
import { useRoads } from '../useRoads'

const pages = ['Overview', 'Roads', 'Traffic', 'Accidents', 'Reports', 'Security', 'Experimental ML']

function Dashboard({ user, onLogout, onSessionEnd, onUserChange }) {
  const roadData = useRoads(onSessionEnd)
  const [page, setPage] = useState('Overview')
  const { roads, loading, error, refresh } = roadData

  return (
    <main className="dashboard">
      <PageHeader user={user} onLogout={onLogout} roadData={roadData} />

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
      {!user.secondStep && page !== 'Security' && (
        <p className="warning">
          Your Admin login is protected only by a password.{' '}
          <button type="button" className="button text" onClick={() => setPage('Security')}>
            Turn on the second login step
          </button>
        </p>
      )}

      {page === 'Overview' && <Overview roads={roads} loading={loading} error={error} />}
      {page === 'Roads' && <RoadsAdmin onChanged={refresh} />}
      {page === 'Traffic' && (
        <RecordsAdmin key="traffic" kindName="traffic" onChanged={refresh} />
      )}
      {page === 'Accidents' && (
        <RecordsAdmin key="accidents" kindName="accidents" onChanged={refresh} />
      )}
      {page === 'Reports' && <ReportsAdmin />}
      {page === 'Security' && <SecurityAdmin user={user} onUserChange={onUserChange} />}
      {page === 'Experimental ML' && <ExperimentalMl />}
    </main>
  )
}

export default Dashboard
