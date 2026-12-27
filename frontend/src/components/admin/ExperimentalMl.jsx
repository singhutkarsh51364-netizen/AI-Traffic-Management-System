import results from '../../data/mlResults.json'

const models = [
  ['Earlier XGBoost method', 'the reported time', results.earlier_xgboost_recipe_up_to_reported_time],
  ['New model', 'the reported time', results.new_model_up_to_reported_time],
  ['New model', '5 minutes before', results.new_model_stops_5_minutes_before]
]
const per100 = share => Math.round(share * 100)

function ExperimentalMl() {
  const main = results.new_model_stops_5_minutes_before

  return (
    <>
      <p className="ml-warning">
        <strong>Experiment only.</strong> These models are too weak to warn drivers.
        They do not change the map, the risk colors or the alerts, which use simple rules.
      </p>

      <section className="panel">
        <h2>Can a model see an accident coming?</h2>
        <p>
          Only slightly. The new model scored {main.test_auc.toFixed(2)}, where 0.50 is
          guessing and 1.00 is perfect. About {100 - per100(main.precision)} of every 100
          warnings were wrong, and it missed about {100 - per100(main.recall)} of every
          100 accidents.
        </p>

        <h3>Results on {results.test_accidents} accidents kept out of training</h3>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">Uses data up to</th>
                <th scope="col">Score (likely range)</th>
                <th scope="col">Correct per 100 warnings</th>
                <th scope="col">Found per 100 accidents</th>
              </tr>
            </thead>
            <tbody>
              {models.map(([name, until, r]) => (
                <tr key={name + until}>
                  <td>{name}</td>
                  <td>{until}</td>
                  <td>
                    {r.test_auc.toFixed(2)} ({r.test_auc_95_interval.map(n => n.toFixed(2)).join(' to ')})
                  </td>
                  <td>{per100(r.precision)}</td>
                  <td>{per100(r.recall)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          The score is AUC: how often the model ranks an accident above a comparison day.
          The range is a 95% interval.
        </p>
      </section>

      <section className="panel">
        <h2>Why the results are weak</h2>
        <ul>
          <li>The data is from motorways in Chattanooga, USA, from November 2020 to April 2021. It is not from Indian roads.</li>
          <li>Accidents are about {per100(results.chance_average_precision)}% of the test records. On real roads they are much rarer, so even more warnings would be wrong.</li>
          <li>The test used traffic from later days to work out what is usual. A live system could not do that.</li>
          <li>The Indian dataset lists only accidents, so a model cannot learn when accidents do not happen.</li>
        </ul>
        <h3>What would help</h3>
        <p>
          Real local accident records with place, date and time, and traffic and weather
          data for the same roads, including times with no accident.
        </p>
      </section>
    </>
  )
}

export default ExperimentalMl
