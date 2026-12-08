import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useRoleAnnouncements from '../../hooks/useRoleAnnouncements';
import AnnouncementPost from '../../components/AnnouncementPost';
import Alert from '../../components/Alert';
import EngagementPanel from '../../components/EngagementPanel';
import FeeTracker from '../../components/FeeTracker';
import WelcomeCard from '../../components/WelcomeCard';
import ExecutiveOverview from './ExecutiveOverview';
import {
  BookIcon,
  CalendarIcon,
  HeartIcon,
  MapPinIcon,
  MegaphoneIcon,
  PhoneIcon,
  UserIcon,
  WalletIcon
} from '../../components/Icons';
import { canonicalArea, formatCourse, formatYear, getHouseNumber, ministryLabel } from '../../data/constants';
import { formatLongDate } from '../../utils/format';

/**
 * /dashboard: leaders and the treasurer get the executive dashboard; everyone else
 * gets the personal member overview. (Two components so neither calls hooks conditionally.)
 */
export default function Overview() {
  const { isLeader, isTreasurer } = useAuth();
  return isLeader || isTreasurer ? <ExecutiveOverview /> : <MemberOverview />;
}

function MemberOverview() {
  const { userProfile, feeStatus } = useAuth();
  const { announcements, recentCount, status } = useRoleAnnouncements();

  const latest = announcements.slice(0, 3);
  const academic = userProfile?.academicDetails;
  const location = [canonicalArea(userProfile?.location?.residentialArea || ''), getHouseNumber(userProfile?.location)]
    .filter(Boolean)
    .join(' · ');

  const snapshot = [
    { icon: PhoneIcon, label: 'Phone', value: userProfile?.phone || '—' },
    { icon: MapPinIcon, label: 'Residence', value: location || '—' },
    { icon: BookIcon, label: 'Course', value: formatCourse(academic) },
    { icon: BookIcon, label: 'Year of Study', value: formatYear(academic?.yearOfStudy) },
    { icon: HeartIcon, label: 'Ministry Wing', value: ministryLabel(userProfile?.ministryWing) },
    { icon: UserIcon, label: 'Member Since', value: formatLongDate(userProfile?.createdAt) }
  ];

  return (
    <div className="view">
      <WelcomeCard
        name={userProfile?.fullName}
        photoUrl={userProfile?.profilePictureUrl}
        actions={[
          { to: '/dashboard/roster', label: 'Worship Roster', icon: CalendarIcon },
          { to: '/dashboard/giving', label: 'My Giving', icon: WalletIcon },
          { to: '/dashboard/announcements', label: 'Updates', icon: MegaphoneIcon, badge: recentCount }
        ]}
      />

      {/* Fee ring beside the engagement graph (one column on phones). */}
      <div className="insight-row">
        <FeeTracker status={feeStatus} />
        <EngagementPanel uid={userProfile?.uid} />
      </div>

      <div className="overview-grid">
        <section className="panel">
          <div className="panel-head">
            <h3>Latest Announcements</h3>
            <Link to="/dashboard/announcements" className="panel-link">
              View all
            </Link>
          </div>

          {status === 'loading' && (
            <div className="panel-loading">
              <span className="spinner" />
              <span>Loading announcements...</span>
            </div>
          )}

          {status === 'error' && (
            <Alert type="error">We couldn't load announcements right now. Check your connection and try again.</Alert>
          )}

          {status === 'ready' && latest.length === 0 && (
            <div className="empty-state">
              <MegaphoneIcon width={26} height={26} />
              <p>No announcements for your group yet.</p>
            </div>
          )}

          {status === 'ready' && latest.length > 0 && (
            <div className="post-stack">
              {latest.map((item) => (
                <AnnouncementPost key={item.id} announcement={item} compact />
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>Profile Snapshot</h3>
            <Link to="/dashboard/profile" className="panel-link">
              Edit
            </Link>
          </div>
          <dl className="snapshot-list">
            {snapshot.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="snapshot-row">
                  <span className="snapshot-icon"><Icon width={16} height={16} /></span>
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              );
            })}
          </dl>
        </section>
      </div>
    </div>
  );
}
