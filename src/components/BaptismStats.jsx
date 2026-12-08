import { CheckIcon, HourglassIcon } from './Icons';

/**
 * Leader-only "Baptism Statistics / Takwimu za Ubatizo" card.
 * Exact counts + percentages in Space Mono; each count is a button that filters the
 * member registry (useful for baptismal-class follow-up). Profiles created before
 * the field existed are shown separately as "Not recorded".
 *
 * props: stats (computeBaptism), ready, active ('baptized' | 'unbaptized' | 'unrecorded' | null),
 *        onSelect(value | null) — clicking the active option again clears it.
 */
export default function BaptismStats({ stats, ready, active = null, onSelect }) {
  const options = [
    {
      value: 'baptized',
      sw: 'Waliobatizwa',
      en: 'Baptized',
      count: stats.baptized,
      pct: stats.baptizedPct,
      icon: CheckIcon
    },
    {
      value: 'unbaptized',
      sw: 'Hawajabatizwa',
      en: 'Not yet baptized',
      count: stats.unbaptized,
      pct: stats.unbaptizedPct,
      icon: HourglassIcon
    }
  ];

  return (
    <section className="panel baptism-card" aria-labelledby="baptism-title">
      <div className="panel-head">
        <h3 id="baptism-title">Baptism Statistics</h3>
        <span className="baptism-sw" lang="sw">
          Takwimu za Ubatizo · leaders only
        </span>
      </div>

      <div className="baptism-bar" aria-hidden="true">
        <span className="is-baptized" style={{ width: `${ready ? stats.baptizedPct : 0}%` }} />
        <span className="is-unbaptized" style={{ width: `${ready ? stats.unbaptizedPct : 0}%` }} />
      </div>

      <div className="baptism-options">
        {options.map(({ value, sw, en, count, pct, icon: Icon }) => (
          <button
            key={value}
            type="button"
            className={`baptism-option is-${value} ${active === value ? 'is-active' : ''}`.trim()}
            aria-pressed={active === value}
            onClick={() => onSelect?.(active === value ? null : value)}
            disabled={!ready}
          >
            <span className="baptism-icon">
              <Icon width={16} height={16} />
            </span>
            <span className="baptism-text">
              <strong lang="sw">{sw}</strong>
              <small>{en}</small>
            </span>
            <span className="baptism-figures font-mono">
              <strong>{ready ? count : '—'}</strong>
              <small>{ready ? `${pct}%` : ''}</small>
            </span>
          </button>
        ))}
      </div>

      {ready && stats.unrecorded > 0 && (
        <button
          type="button"
          className={`baptism-unrecorded btn-link ${active === 'unrecorded' ? 'is-active' : ''}`.trim()}
          onClick={() => onSelect?.(active === 'unrecorded' ? null : 'unrecorded')}
        >
          <span className="font-mono">{stats.unrecorded}</span> profile{stats.unrecorded === 1 ? '' : 's'} (
          <span className="font-mono">{stats.unrecordedPct}%</span>) not yet recorded — show them
        </button>
      )}
    </section>
  );
}
