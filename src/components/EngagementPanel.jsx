import useEngagement, { recentMonths } from '../hooks/useEngagement';
import EngagementChart from './charts/EngagementChart';
import Alert from './Alert';
import { ChurchIcon } from './Icons';
import { ENGAGEMENT_METRICS } from '../data/constants';

const MONTHS_SHOWN = 6;

/**
 * "Personal Fellowship Engagement Analytics" card: three summary stat pills
 * (Mahudhurio ya Ibada · Vikao vya Ustawi · Idara na Huduma) above a responsive SVG
 * bar chart of the last six months of leader-recorded counts. Shows a clean empty
 * state until the first month is recorded.
 */
export default function EngagementPanel({ uid }) {
  const { records, status, loadedAt, retry } = useEngagement(uid);
  const months = recentMonths(loadedAt, MONTHS_SHOWN);
  const recorded = months.filter((m) => records[m.id]);

  const totals = ENGAGEMENT_METRICS.map((metric) => ({
    ...metric,
    total: recorded.reduce((sum, m) => sum + (Number(records[m.id][metric.key]) || 0), 0)
  }));

  return (
    <section className="panel engagement-panel" aria-labelledby="engagement-title">
      <div className="engagement-head">
        <div>
          <h3 id="engagement-title">Personal Engagement Analytics</h3>
          <span className="engagement-sw" lang="sw">Mwenendo wa Ushiriki wa Kiroho</span>
        </div>
        <span className="engagement-range font-mono">{MONTHS_SHOWN} months</span>
      </div>

      {status === 'loading' && (
        <div className="panel-loading">
          <span className="spinner" />
          <span>Loading your engagement...</span>
        </div>
      )}

      {status === 'error' && (
        <Alert type="error">
          Your engagement record could not be loaded.{' '}
          <button type="button" className="btn-link" onClick={retry}>Retry</button>
        </Alert>
      )}

      {status === 'ready' && (
        <>
          <ul className="engagement-pills" aria-label={`Totals for the last ${MONTHS_SHOWN} months`}>
            {totals.map((metric) => (
              <li key={metric.key} className="engagement-pill" style={{ '--metric': metric.color }}>
                <strong className="font-mono">{recorded.length ? metric.total : 0}</strong>
                <span lang="sw">{metric.sw}</span>
              </li>
            ))}
          </ul>

          {recorded.length > 0 ? (
            <EngagementChart months={months} records={records} />
          ) : (
            <div className="engagement-empty">
              <span className="engagement-empty-icon" aria-hidden="true">
                <ChurchIcon width={22} height={22} />
              </span>
              <strong>No engagement recorded yet</strong>
              <p>
                Fellowship leaders log monthly service attendance, welfare sessions and ministry service. Your bars
                appear here after the first month is recorded.
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
