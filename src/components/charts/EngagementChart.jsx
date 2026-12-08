import { useId } from 'react';
import { ENGAGEMENT_METRICS } from '../../data/constants';
import '../../styles/charts.css';

// A compact viewBox keeps axis text legible when the chart scales down to a 360px phone.
const WIDTH = 400;
const HEIGHT = 220;
const PAD = { top: 14, right: 8, bottom: 28, left: 26 };

const niceMax = (value) => (value <= 4 ? 4 : Math.ceil(value / 4) * 4);

/** Bar path with rounded top corners only (flat on the baseline). */
function barPath(x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h));
  return [
    `M${x},${y + h}`,
    `V${y + radius}`,
    `Q${x},${y} ${x + radius},${y}`,
    `H${x + w - radius}`,
    `Q${x + w},${y} ${x + w},${y + radius}`,
    `V${y + h}`,
    'Z'
  ].join(' ');
}

/**
 * Responsive pure-SVG grouped bar chart of a member's monthly fellowship engagement.
 * months: [{ id: 'YYYY-MM', label: 'Oct' }]; records: { 'YYYY-MM': { attendance, welfare, ministry } }.
 * Months without a record show a faint baseline dash (never fabricated zero bars).
 */
export default function EngagementChart({ months, records, title = 'Personal fellowship engagement' }) {
  const id = useId();
  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;

  const values = months.flatMap((m) => ENGAGEMENT_METRICS.map((metric) => Number(records[m.id]?.[metric.key]) || 0));
  const maxY = niceMax(Math.max(1, ...values));
  const step = months.length > 0 ? plotW / months.length : plotW;
  const groupW = Math.min(42, step * 0.7);
  const barW = groupW / ENGAGEMENT_METRICS.length;
  const baseline = PAD.top + plotH;

  const y = (v) => baseline - (v / maxY) * plotH;
  const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxY * f));

  const description = months
    .map((m) => {
      const record = records[m.id];
      if (!record) return `${m.label}: not recorded`;
      return `${m.label}: ${ENGAGEMENT_METRICS.map((metric) => `${metric.label} ${record[metric.key] ?? 0}`).join(', ')}`;
    })
    .join('; ');

  return (
    <figure className="engagement">
      <svg
        width="100%"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-labelledby={`${id}-t ${id}-d`}
        preserveAspectRatio="xMidYMid meet"
      >
        <title id={`${id}-t`}>{title}</title>
        <desc id={`${id}-d`}>{description}</desc>

        {grid.map((value) => (
          <g key={value}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y(value)}
              y2={y(value)}
              className={value === 0 ? 'engagement-baseline' : 'engagement-grid'}
            />
            <text x={PAD.left - 6} y={y(value) + 3.5} className="engagement-axis" textAnchor="end">
              {value}
            </text>
          </g>
        ))}

        {months.map((m, i) => {
          const record = records[m.id];
          const groupX = PAD.left + step * i + (step - groupW) / 2;
          return (
            <g key={m.id} className={record ? 'engagement-group' : 'engagement-group is-empty'}>
              {record ? (
                ENGAGEMENT_METRICS.map((metric, j) => {
                  const value = Number(record[metric.key]) || 0;
                  const h = Math.max(0, baseline - y(value));
                  return (
                    <path
                      key={metric.key}
                      className="engagement-bar"
                      style={{ animationDelay: `${i * 70 + j * 40}ms` }}
                      d={barPath(groupX + j * barW + 1, baseline - h, Math.max(2, barW - 2), h, 3)}
                      fill={metric.color}
                    >
                      <title>{`${m.label} · ${metric.sw}: ${value}`}</title>
                    </path>
                  );
                })
              ) : (
                <rect className="engagement-placeholder" x={groupX} y={baseline - 3} width={groupW} height="3" rx="1.5" />
              )}
              <text x={PAD.left + step * i + step / 2} y={HEIGHT - 9} className="engagement-axis" textAnchor="middle">
                {m.label}
              </text>
            </g>
          );
        })}
      </svg>

      <figcaption className="engagement-legend">
        {ENGAGEMENT_METRICS.map((metric) => (
          <span key={metric.key}>
            <i className="engagement-key" style={{ background: metric.color }} aria-hidden="true" />
            <span lang="sw">{metric.sw}</span>
            <small>{metric.label}</small>
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
