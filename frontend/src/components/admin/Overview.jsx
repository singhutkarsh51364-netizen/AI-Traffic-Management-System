import { useState } from 'react'
import RoadList from '../RoadList'
import RoadMap from '../RoadMap'
import {
  formatAge,
  formatDate,
  getRoadPositions,
  riskColors
} from '../../roadUtils'

function Tile({ label, value, color }) {
  return (
    <div className="tile">
      <span>
        {color && <i style={{ backgroundColor: color }} />}
        {label}
      </span>
      <strong>{value}</strong>
    </div>
  )
}

function RoadDetails({ road }) {
  if (!road) {
    return <p className="note">Click a road in the list or on the map to see its details.</p>
  }

  const facts = [
    ['Risk', `${road.riskLevel} (score ${road.riskScore ?? 'unknown'})`],
    ['Place', `${road.city} · ${road.roadType}`],
    ['Size', `${road.lengthKm} km, ${road.numberOfLanes} lanes`],
    ['Speed limit', road.speedLimit == null ? 'Unknown' : `${road.speedLimit} km/h`],
    ['Average speed', road.averageSpeed == null ? 'Unknown' : `${road.averageSpeed} km/h`],
    ['Vehicles counted', road.vehicleCount ?? 'Unknown'],
    ['Congestion', road.congestionLevel ?? 'Unknown'],
    ['Recorded accidents', road.accidentCount],
    [
      'Traffic data',
      road.trafficRecordedAt
        ? `${formatDate(road.trafficRecordedAt)} (${formatAge(road.trafficRecordedAt)}, not live)`
        : 'No record'
    ]
  ]

  return (
    <section className="panel">
      <h2>{road.roadName}</h2>
      <dl>
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <h3>Why this score</h3>
      <ul>
        {road.reasons.map(reason => <li key={reason}>{reason}</li>)}
      </ul>
    </section>
  )
}

function Overview({ roads, loading, error }) {
  const [search, setSearch] = useState('')
  const [level, setLevel] = useState('All')
  const [selectedId, setSelectedId] = useState(null)
  // A new object on every list click, so clicking the same road works again.
  const [focus, setFocus] = useState(null)

  const text = search.trim().toLowerCase()
  const shown = roads.filter(
    road =>
      (level === 'All' || road.riskLevel === level) &&
      `${road.roadName} ${road.city}`.toLowerCase().includes(text)
  )
  // Before the first load the numbers are not known yet, so do not show 0.
  const show = value => (loading && roads.length === 0 ? '…' : value)
  const count = name => roads.filter(road => road.riskLevel === name).length
  const accidents = roads.reduce((sum, road) => sum + road.accidentCount, 0)

  return (
    <>
      <div className="tiles">
        <Tile label="Active roads" value={show(roads.length)} />
        {Object.entries(riskColors).map(([name, color]) => (
          <Tile key={name} label={`${name} risk`} value={show(count(name))} color={color} />
        ))}
        <Tile label="Recorded accidents" value={show(accidents)} />
      </div>

      <div className="filters">
        <label>
          Search
          <input
            type="search"
            placeholder="Road or city"
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
        </label>
        <label>
          Risk level
          <select value={level} onChange={event => setLevel(event.target.value)}>
            <option>All</option>
            {Object.keys(riskColors).map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
      </div>

      {!loading && !error && shown.length === 0 && (
        <p role="status">
          {roads.length === 0 ? 'There are no active roads yet.' : 'No road matches your filters.'}
        </p>
      )}

      <div className="map-layout">
        <RoadList
          roads={shown}
          selectedId={selectedId}
          onSelect={id => {
            setSelectedId(id)
            setFocus({ id })
          }}
        />
        <RoadMap
          roads={shown.filter(road => getRoadPositions(road) !== null)}
          focus={focus}
          onSelect={setSelectedId}
        />
      </div>

      <RoadDetails road={shown.find(road => road.id === selectedId)} />

      <p className="note">
        Roads whose name starts with DEMO are made-up samples, and their straight lines do
        not follow real roads. Reported black spots are on the Reports page. Scores come from simple rules and
        are not accident probabilities. Accident counts also depend on road length,
        how many vehicles use the road, and how many accidents get reported.
      </p>
    </>
  )
}

export default Overview
