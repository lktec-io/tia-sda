import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LockIcon } from './Icons';
import { ROLE_LABELS } from '../data/constants';

/**
 * Treasurer-only gate for the Treasury (tithe & offering records). Ordinary leaders
 * are deliberately excluded. Must sit inside <ProtectedRoute>.
 */
export default function TreasurerGuard({ children }) {
  const { userRole, isTreasurer } = useAuth();

  if (!isTreasurer) {
    return (
      <div className="view">
        <section className="access-denied">
          <span className="access-denied-icon">
            <LockIcon width={30} height={30} />
          </span>
          <h2>Treasury access only</h2>
          <p>
            Tithe and offering records are private to the church treasurer. Your account is registered as{' '}
            <strong>{ROLE_LABELS[userRole] || userRole || 'unknown'}</strong>.
          </p>
          <p className="access-denied-hint">
            Your own giving is always available under <strong>My Giving</strong>.
          </p>
          <Link to="/dashboard/giving" className="btn btn-primary">Open My Giving</Link>
        </section>
      </div>
    );
  }

  return children ?? <Outlet />;
}
