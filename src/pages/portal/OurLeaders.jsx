import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useDirectory from '../../hooks/useDirectory';
import Alert from '../../components/Alert';
import MemberAvatar from '../../components/MemberAvatar';
import { PhoneIcon, ShieldIcon } from '../../components/Icons';
import { LEADERSHIP_POSITIONS, formatYear, isOfficerRole, positionRank } from '../../data/constants';
import { byName } from '../../lib/directory';

// WhatsApp needs the international form: 0712 345 678 → 255712345678 (Tanzania).
const whatsappNumber = (phone = '') => {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('255')) return digits;
  if (digits.startsWith('0')) return `255${digits.slice(1)}`;
  return digits;
};

const telHref = (phone = '') => `tel:${phone.replace(/[^\d+]/g, '')}`;

// "Mwenyekiti (Chairperson)" → { sw: 'Mwenyekiti', en: 'Chairperson' }
const splitPosition = (position = '') => {
  const match = /^(.*?)\s*\((.*)\)$/.exec(position);
  return match ? { sw: match[1], en: match[2] } : { sw: position, en: '' };
};

function WhatsAppIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 2s.8 2.3.9 2.5c.1.2 1.6 2.5 4 3.5 1.5.6 2.1.7 2.8.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}

function LeaderCard({ leader }) {
  const { sw, en } = splitPosition(leader.leadershipPosition);
  const phone = leader.contactPhone || '';
  const wa = whatsappNumber(phone);
  const course = [leader.courseCode, leader.yearOfStudy ? formatYear(leader.yearOfStudy) : ''].filter(Boolean).join(' · ');

  return (
    <li className="leader-card">
      <MemberAvatar name={leader.fullName || ''} photoUrl={leader.profilePictureUrl} size="lg" />
      <div className="leader-card-body">
        <span className="leader-position" title={leader.leadershipPosition}>
          <ShieldIcon width={13} height={13} />
          <span lang="sw">{sw}</span>
        </span>
        <h3>{leader.fullName || 'Church leader'}</h3>
        {en && <span className="leader-role-en">{en}</span>}
        {course && <span className="leader-course font-mono">{course}</span>}
      </div>

      {phone ? (
        <div className="leader-contact">
          <a className="btn btn-outline btn-sm" href={telHref(phone)} aria-label={`Call ${leader.fullName}`}>
            <PhoneIcon width={15} height={15} />
            <span>Call</span>
          </a>
          {wa && (
            <a
              className="btn btn-primary btn-sm"
              href={`https://wa.me/${wa}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`WhatsApp ${leader.fullName} (opens in a new tab)`}
            >
              <WhatsAppIcon width={15} height={15} />
              <span>WhatsApp</span>
            </a>
          )}
        </div>
      ) : (
        <p className="leader-no-contact">Contact through the church office</p>
      )}
    </li>
  );
}

/**
 * /dashboard/leaders — "Our Leaders / Viongozi Wetu".
 * Every signed-in member sees the church & TUCASA office holders, in official hierarchy
 * order, from the member-safe Flock Directory. A phone number (Call / WhatsApp) appears
 * only for leaders who chose to share it in My Profile.
 */
export default function OurLeaders() {
  const { userProfile } = useAuth();
  const { entries, status, error, retry } = useDirectory();

  const leaders = useMemo(
    () =>
      entries
        .filter((e) => LEADERSHIP_POSITIONS.includes(e.leadershipPosition))
        .sort((a, b) => positionRank(a.leadershipPosition) - positionRank(b.leadershipPosition) || byName(a, b)),
    [entries]
  );

  const missingOwnPosition = isOfficerRole(userProfile?.role) && !userProfile?.leadershipPosition;

  return (
    <div className="view">
      <div className="view-head">
        <div>
          <h2>Our Leaders</h2>
          <p>
            Viongozi Wetu · the church and TUCASA TIA Mbeya leadership team.
          </p>
        </div>
      </div>

      {missingOwnPosition && (
        <Alert type="info">
          You are not listed yet. Choose your leadership position in{' '}
          <Link to="/dashboard/profile" className="btn-link">
            My Profile
          </Link>
          .
        </Alert>
      )}

      {status === 'error' && (
        <Alert type="error">
          The leadership list could not be loaded.{' '}
          <button type="button" className="btn-link" onClick={retry}>
            Retry
          </button>
          {error?.code === 'permission-denied' && ' (check that the latest firestore.rules are deployed)'}
        </Alert>
      )}

      {status === 'loading' && (
        <div className="panel panel-loading">
          <span className="spinner" />
          <span>Loading leaders...</span>
        </div>
      )}

      {status === 'ready' && leaders.length === 0 && (
        <div className="panel empty-state">
          <ShieldIcon width={28} height={28} />
          <p>No leadership positions have been published yet.</p>
        </div>
      )}

      {status === 'ready' && leaders.length > 0 && (
        <ul className="leaders-grid" aria-label="Church leaders by position">
          {leaders.map((leader) => (
            <LeaderCard key={leader.id || leader.uid} leader={leader} />
          ))}
        </ul>
      )}
    </div>
  );
}
