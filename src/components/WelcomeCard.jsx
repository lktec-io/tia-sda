import { useState } from 'react';
import MemberAvatar from './MemberAvatar';
import { CalendarIcon } from './Icons';

const fmt = (date, opts) => date.toLocaleDateString('en-GB', opts);

/** Today's date and the Sabbath badge text, computed once when the card mounts. */
function sabbathBadge() {
  const today = new Date();
  const isSabbath = today.getDay() === 6;
  const next = new Date(today);
  next.setDate(today.getDate() + ((6 - today.getDay() + 7) % 7));
  return {
    today: fmt(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    sabbath: isSabbath
      ? 'Sabato Njema · Today'
      : `Next Sabbath · ${fmt(next, { weekday: 'short', day: 'numeric', month: 'short' })}`
  };
}

/**
 * "Welcome back" header card shared by the member and leader overviews:
 * avatar, greeting, role pill, today's date and the (next) Sabbath in Space Mono.
 */
export default function WelcomeCard({ name, photoUrl, roleLabel, eyebrow, summary, children }) {
  const [dates] = useState(sabbathBadge);
  const firstName = (name || '').trim().split(/\s+/)[0] || 'friend';

  return (
    <section className="welcome-card" aria-labelledby="welcome-title">
      <div className="welcome-card-main">
        <MemberAvatar name={name || ''} photoUrl={photoUrl} size="lg" showStatus />
        <div className="welcome-card-text">
          {eyebrow && <span className="welcome-card-eyebrow">{eyebrow}</span>}
          <h2 id="welcome-title">Welcome back, {firstName}</h2>
          <span className="welcome-card-sw" lang="sw">Karibu tena nyumbani</span>
          {summary && <p>{summary}</p>}
        </div>
      </div>

      <div className="welcome-card-meta">
        <span className="role-pill">{roleLabel}</span>
        <span className="date-badge font-mono">
          <CalendarIcon width={14} height={14} />
          {dates.sabbath}
        </span>
        <span className="welcome-card-today font-mono">{dates.today}</span>
        {children}
      </div>
    </section>
  );
}
