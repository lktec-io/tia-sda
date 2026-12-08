import { useState } from 'react';
import { Link } from 'react-router-dom';
import MemberAvatar from './MemberAvatar';
import { CalendarIcon } from './Icons';

const fmt = (date, opts) => date.toLocaleDateString('en-GB', opts);

/** The (next) Sabbath badge text, computed once when the card mounts. */
function sabbathBadge() {
  const today = new Date();
  if (today.getDay() === 6) return 'Sabato Njema · Today';
  const next = new Date(today);
  next.setDate(today.getDate() + ((6 - today.getDay() + 7) % 7));
  return `Next Sabbath · ${fmt(next, { weekday: 'short', day: 'numeric', month: 'short' })}`;
}

/**
 * Calm "Welcome back" header shared by the member and leader overviews:
 * avatar, greeting, the (next) Sabbath in Space Mono, and 2–3 quick actions.
 * (The role is already shown in the top bar, so it is not repeated here.)
 * actions: [{ to, label, icon: Component, badge?: number }]
 */
export default function WelcomeCard({ name, photoUrl, actions = [] }) {
  const [sabbath] = useState(sabbathBadge);
  const firstName = (name || '').trim().split(/\s+/)[0] || 'friend';

  return (
    <section className="welcome-card" aria-labelledby="welcome-title">
      <div className="welcome-card-main">
        <MemberAvatar name={name || ''} photoUrl={photoUrl} size="lg" />
        <div className="welcome-card-text">
          <h2 id="welcome-title">Welcome back, {firstName}</h2>
          <span className="welcome-card-sw" lang="sw">
            Karibu tena nyumbani
          </span>
        </div>
      </div>

      <div className="welcome-card-meta">
        <span className="date-badge font-mono">
          <CalendarIcon width={14} height={14} />
          {sabbath}
        </span>
      </div>

      {actions.length > 0 && (
        <nav className="welcome-actions" aria-label="Quick actions">
          {actions.map(({ to, label, icon: Icon, badge }) => (
            <Link key={to} to={to} className="welcome-action">
              {Icon && <Icon width={16} height={16} />}
              <span>{label}</span>
              {badge > 0 && (
                <span className="welcome-action-badge font-mono" aria-label={`${badge} new`}>
                  {badge}
                </span>
              )}
            </Link>
          ))}
        </nav>
      )}
    </section>
  );
}
