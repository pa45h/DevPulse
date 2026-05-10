import { useEffect, useMemo, useState } from 'react';

const formatDays = (value) => `${value.toFixed(1)} days`;
const formatPercent = (value) => `${value.toFixed(1)}%`;

const signalTone = {
  'Healthy flow': 'good',
  'Quality watch': 'warning',
  'Needs review': 'danger',
  'Watch bottlenecks': 'warning'
};

const loadJson = async (url, signal) => {
  const response = await fetch(url, { signal });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || 'Failed to load data.');
  }

  return response.json();
};

function App() {
  const [bootstrap, setBootstrap] = useState(null);
  const [view, setView] = useState('ic');
  const [developerId, setDeveloperId] = useState('');
  const [month, setMonth] = useState('');
  const [profile, setProfile] = useState(null);
  const [managerData, setManagerData] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingManagers, setLoadingManagers] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    loadJson('/api/bootstrap', controller.signal)
      .then((data) => {
        setBootstrap(data);
        setDeveloperId(data.defaultDeveloperId);
        setMonth(data.defaultMonth);
      })
      .catch((loadError) => {
        if (loadError.name !== 'AbortError') {
          setError(loadError.message);
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!developerId || !month) {
      return undefined;
    }

    const controller = new AbortController();
    setLoadingProfile(true);
    setError('');

    loadJson(
      `/api/profile?developerId=${encodeURIComponent(developerId)}&month=${encodeURIComponent(month)}`,
      controller.signal
    )
      .then((data) => setProfile(data))
      .catch((loadError) => {
        if (loadError.name !== 'AbortError') {
          setError(loadError.message);
        }
      })
      .finally(() => setLoadingProfile(false));

    return () => controller.abort();
  }, [developerId, month]);

  useEffect(() => {
    if (view !== 'manager' || !month) {
      return undefined;
    }

    const controller = new AbortController();
    setLoadingManagers(true);
    setError('');

    loadJson(`/api/managers?month=${encodeURIComponent(month)}`, controller.signal)
      .then((data) => setManagerData(data))
      .catch((loadError) => {
        if (loadError.name !== 'AbortError') {
          setError(loadError.message);
        }
      })
      .finally(() => setLoadingManagers(false));

    return () => controller.abort();
  }, [view, month]);

  const developerOptions = bootstrap?.developers ?? [];
  const monthOptions = bootstrap?.months ?? [];
  const selectedDeveloper = useMemo(
    () => developerOptions.find((entry) => entry.developerId === developerId),
    [developerOptions, developerId]
  );

  const signal = profile?.signal ?? 'Healthy flow';
  const tone = signalTone[signal] ?? 'good';

  return (
    <div className="app-shell">
      <header className="hero">
        <div>
          <span className="eyebrow">DevPulse Compass</span>
          <h1>Turn delivery metrics into a clear next move.</h1>
          <p className="hero-copy">
            A focused view for developers and leads that explains what the metrics are saying,
            why the pattern looks that way, and what to try next.
          </p>
        </div>
        <div className="hero-stat">
          <span>Current signal</span>
          <strong className={`signal-pill ${tone}`}>{signal}</strong>
          <p>Built from the workbook&apos;s monthly metric examples and a lightweight reasoning layer.</p>
        </div>
      </header>

      <nav className="tab-row" aria-label="View selector">
        <button className={view === 'ic' ? 'tab active' : 'tab'} onClick={() => setView('ic')}>
          Individual contributor view
        </button>
        <button
          className={view === 'manager' ? 'tab active' : 'tab'}
          onClick={() => setView('manager')}
        >
          Manager summary
        </button>
      </nav>

      {error ? <div className="error-banner">{error}</div> : null}

      {view === 'ic' ? (
        <main className="content-grid">
          <section className="panel controls-panel">
            <div className="control-group">
              <label htmlFor="developer">Developer</label>
              <select
                id="developer"
                value={developerId}
                onChange={(event) => setDeveloperId(event.target.value)}
                disabled={!bootstrap}
              >
                {developerOptions.map((developer) => (
                  <option key={developer.developerId} value={developer.developerId}>
                    {developer.developerName} · {developer.teamName}
                  </option>
                ))}
              </select>
            </div>
            <div className="control-group">
              <label htmlFor="month">Month</label>
              <select id="month" value={month} onChange={(event) => setMonth(event.target.value)}>
                {monthOptions.map((entry) => (
                  <option key={entry} value={entry}>
                    {entry}
                  </option>
                ))}
              </select>
            </div>
          </section>

          <section className="panel profile-panel">
            <div className="profile-header">
              <div>
                <span className="section-label">IC profile</span>
                <h2>
                  {selectedDeveloper?.developerName || 'Loading developer'} · {month}
                </h2>
                <p>
                  {selectedDeveloper?.teamName || 'Team'} · {selectedDeveloper?.serviceType || 'service'}
                  {' '}· {selectedDeveloper?.level || 'level'}
                </p>
              </div>
              <div className={`signal-chip ${tone}`}>{signal}</div>
            </div>

            {loadingProfile || !profile ? (
              <div className="skeleton-grid">
                <div className="skeleton card" />
                <div className="skeleton card" />
                <div className="skeleton card" />
              </div>
            ) : (
              <>
                <div className="metric-grid">
                  <MetricCard
                    label="Lead time"
                    value={formatDays(profile.metrics.leadTimeDays)}
                    helper={`vs team ${profile.teamAverages.avgLeadTimeDays.toFixed(1)}d`}
                  />
                  <MetricCard
                    label="Cycle time"
                    value={formatDays(profile.metrics.cycleTimeDays)}
                    helper={`vs team ${profile.teamAverages.avgCycleTimeDays.toFixed(1)}d`}
                  />
                  <MetricCard
                    label="Bug rate"
                    value={formatPercent(profile.metrics.bugRatePct)}
                    helper={`vs team ${profile.teamAverages.bugRatePct.toFixed(1)}%`}
                  />
                  <MetricCard
                    label="PR throughput"
                    value={String(profile.metrics.prThroughput)}
                    helper="merged PRs"
                  />
                  <MetricCard
                    label="Deployment frequency"
                    value={String(profile.metrics.deploymentFrequency)}
                    helper="successful prod deploys"
                  />
                  <MetricCard
                    label="Issues done"
                    value={String(profile.metrics.issuesDone)}
                    helper="completed tickets"
                  />
                </div>

                <div className="story-grid">
                  <article className="story-panel insight-panel">
                    <span className="section-label">Interpretation</span>
                    <p>{profile.story}</p>
                  </article>
                  <article className="story-panel">
                    <span className="section-label">Why this signal</span>
                    <ul className="evidence-list">
                      {profile.evidence.map((item) => (
                        <li key={item.label}>
                          <strong>{item.label}</strong>
                          <span>{item.value}</span>
                          <small>{item.note}</small>
                        </li>
                      ))}
                    </ul>
                  </article>
                </div>

                <article className="story-panel action-panel">
                  <span className="section-label">Practical next steps</span>
                  <ol className="next-step-list">
                    {profile.nextSteps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </article>
              </>
            )}
          </section>
        </main>
      ) : (
        <main className="content-grid manager-layout">
          <section className="panel controls-panel">
            <div className="control-group full-width">
              <label htmlFor="manager-month">Month</label>
              <select id="manager-month" value={month} onChange={(event) => setMonth(event.target.value)}>
                {monthOptions.map((entry) => (
                  <option key={entry} value={entry}>
                    {entry}
                  </option>
                ))}
              </select>
            </div>
          </section>

          <section className="panel profile-panel">
            <div className="profile-header">
              <div>
                <span className="section-label">Manager summary</span>
                <h2>{month}</h2>
                <p>A lightweight read on delivery health across each manager&apos;s team.</p>
              </div>
            </div>

            {loadingManagers || !managerData ? (
              <div className="skeleton-grid">
                <div className="skeleton card" />
                <div className="skeleton card" />
                <div className="skeleton card" />
              </div>
            ) : (
              <div className="manager-grid">
                {managerData.summaries.map((summary) => {
                  const managerTone = signalTone[summary.signal] ?? 'good';

                  return (
                    <article className="story-panel manager-card" key={summary.managerId}>
                      <div className="manager-head">
                        <div>
                          <strong>{summary.managerName}</strong>
                          <span>{summary.teamSize} developers</span>
                        </div>
                        <span className={`signal-chip ${managerTone}`}>{summary.signal}</span>
                      </div>
                      <dl className="manager-stats">
                        <div>
                          <dt>Lead time</dt>
                          <dd>{summary.avgLeadTimeDays.toFixed(1)} days</dd>
                        </div>
                        <div>
                          <dt>Cycle time</dt>
                          <dd>{summary.avgCycleTimeDays.toFixed(1)} days</dd>
                        </div>
                        <div>
                          <dt>Bug rate</dt>
                          <dd>{summary.avgBugRatePct.toFixed(1)}%</dd>
                        </div>
                      </dl>
                      <p className="manager-note">Team: {summary.teamMembers}</p>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      )}
    </div>
  );
}

function MetricCard({ label, value, helper }) {
  return (
    <article className="metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{helper}</small>
    </article>
  );
}

export default App;