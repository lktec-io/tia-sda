import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import {
  CalendarIcon,
  CloseIcon,
  GridIcon,
  HomeIcon,
  LogoutIcon,
  MegaphoneIcon,
  MenuIcon,
  SendIcon,
  ShieldIcon,
  UserIcon,
  UsersIcon,
  WalletIcon
} from '../components/Icons';
import MemberAvatar from '../components/MemberAvatar';
import useRoleAnnouncements from '../hooks/useRoleAnnouncements';
import useDirectorySync from '../hooks/useDirectorySync';
import { formatRole } from '../data/constants';
import '../styles/dashboard.css';
import '../styles/portal-shell.css';

const MEMBER_NAV = [
  { to: '/dashboard', label: 'Overview', icon: GridIcon, end: true },
  { to: '/dashboard/announcements', label: 'Updates', icon: MegaphoneIcon, alert: true },
  { to: '/dashboard/roster', label: 'Worship Roster', icon: CalendarIcon },
  { to: '/dashboard/giving', label: 'My Giving', icon: WalletIcon },
  { to: '/dashboard/directory', label: 'Flock Directory', icon: UsersIcon },
  { to: '/dashboard/leaders', label: 'Our Leaders', icon: ShieldIcon },
  { to: '/dashboard/profile', label: 'My Profile', icon: UserIcon }
];

const LEADER_NAV = [
  { to: '/leader', label: 'Command Center', icon: ShieldIcon, end: true },
  { to: '/leader/publish', label: 'Publish', icon: SendIcon },
  { to: '/dashboard/schedule-worship', label: 'Manage Roster', icon: CalendarIcon }
];

// Treasurer only: leaders never see offering records.
const TREASURER_NAV = [{ to: '/leader/treasury', label: 'Treasury', icon: WalletIcon }];

// One short, single-line title per page (the only page header in the portal).
const PAGE_TITLES = {
  '/dashboard': 'Overview',
  '/dashboard/announcements': 'Updates',
  '/dashboard/directory': 'Flock Directory',
  '/dashboard/leaders': 'Our Leaders',
  '/dashboard/roster': 'Worship Roster',
  '/dashboard/giving': 'My Giving',
  '/dashboard/profile': 'My Profile',
  '/dashboard/schedule-worship': 'Manage Roster',
  '/leader': 'Command Center',
  '/leader/publish': 'Publish',
  '/leader/treasury': 'Treasury'
};

const titleFor = (path) => PAGE_TITLES[path] || (path.startsWith('/leader/publish/') ? 'Edit Announcement' : 'Portal');

function NavGroup({ label, items, onNavigate, recentCount }) {
  return (
    <div className="shell-group">
      {label && <p className="shell-group-label">{label}</p>}
      <ul>
        {items.map((item) => {
          const Icon = item.icon;
          const alert = item.alert && recentCount > 0;
          return (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) => `shell-link ${isActive ? 'is-active' : ''}`.trim()}
                onClick={onNavigate}
              >
                <Icon width={18} height={18} />
                <span className="shell-link-label">{item.label}</span>
                {alert && (
                  <span className="shell-count font-mono" aria-label={`${recentCount} new in the last 48 hours`}>
                    {recentCount}
                  </span>
                )}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Portal shell for every signed-in page.
 * - ≥ 768px: light 256px sidebar (scrolling links, Logout pinned at the bottom) + one
 *   60px top bar (page title · avatar + role).
 * - < 768px: the same sidebar becomes a slide-out drawer, opened from "Menu" in the
 *   single 64px bottom tab bar (Overview · Updates · My Giving/Treasury · Menu).
 * Each view fades up on entry (.page-enter).
 */
export default function Dashboard() {
  const { currentUser, userProfile, isLeader, isTreasurer, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  // Posts from the last 48 h for this user's audience → unread counters.
  const { recentCount } = useRoleAnnouncements();
  // Keeps this user's Flock Directory card (photo, name, course, ministry) current.
  useDirectorySync(userProfile);

  const cleanPath = pathname.replace(/\/$/, '') || '/';
  const pageTitle = titleFor(cleanPath);
  const roleLabel = formatRole(userProfile);

  const tabs = [
    { to: '/dashboard', label: 'Overview', icon: GridIcon, end: true },
    { to: '/dashboard/announcements', label: 'Updates', icon: MegaphoneIcon, alert: true },
    isTreasurer
      ? { to: '/leader/treasury', label: 'Treasury', icon: WalletIcon }
      : { to: '/dashboard/giving', label: 'My Giving', icon: WalletIcon }
  ];

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  const closeDrawer = () => setDrawerOpen(false);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate('/', { replace: true });
    } catch (error) {
      console.error('Logout error:', error);
      setSigningOut(false);
    }
  };

  return (
    <div className={`portal shell ${drawerOpen ? 'is-drawer-open' : ''}`.trim()}>
      <aside className="shell-sidebar" id="portal-sidebar" aria-label="Portal navigation">
        <div className="shell-brand">
          <Link to="/" className="shell-brand-link" onClick={closeDrawer}>
            <BrandLogo />
            <span>
              <strong>TIA SDA Church</strong>
              <small>TUCASA Mbeya</small>
            </span>
          </Link>
          <button type="button" className="shell-close" onClick={closeDrawer} aria-label="Close menu">
            <CloseIcon width={18} height={18} />
          </button>
        </div>

        <nav className="shell-nav">
          <NavGroup items={MEMBER_NAV} onNavigate={closeDrawer} recentCount={recentCount} />
          {isLeader && <NavGroup label="Leadership" items={LEADER_NAV} onNavigate={closeDrawer} />}
          {isTreasurer && <NavGroup label="Treasury" items={TREASURER_NAV} onNavigate={closeDrawer} />}
        </nav>

        {/* Pinned footer: always visible, never scrolled away. */}
        <div className="shell-foot">
          <Link to="/" className="shell-link" onClick={closeDrawer}>
            <HomeIcon width={18} height={18} />
            <span className="shell-link-label">Public Website</span>
          </Link>
          <button type="button" className="shell-link shell-logout" onClick={handleLogout} disabled={signingOut}>
            <LogoutIcon width={18} height={18} />
            <span className="shell-link-label">{signingOut ? 'Signing out…' : 'Logout'}</span>
          </button>
        </div>
      </aside>

      <button
        type="button"
        className="shell-scrim"
        onClick={closeDrawer}
        aria-label="Close menu"
        tabIndex={drawerOpen ? 0 : -1}
      />

      <div className="shell-body">
        <header className="shell-topbar">
          <h1 className="shell-title">{pageTitle}</h1>
          <Link to="/dashboard/profile" className="shell-user" aria-label={`My profile (${roleLabel})`}>
            <MemberAvatar
              name={userProfile?.fullName || currentUser?.email || ''}
              photoUrl={userProfile?.profilePictureUrl}
              size="sm"
            />
            <span className="shell-role">{roleLabel}</span>
          </Link>
        </header>

        <main className="shell-main">
          <Suspense
            fallback={
              <div className="panel panel-loading" role="status">
                <span className="spinner" />
                <span>Loading…</span>
              </div>
            }
          >
            {/* Keyed by route so each view replays the entrance animation. */}
            <div key={cleanPath} className="shell-content page-enter">
              <Outlet />
            </div>
          </Suspense>
        </main>
      </div>

      <nav className="shell-tabbar" aria-label="Quick navigation">
        {tabs.map((item) => {
          const Icon = item.icon;
          const alert = item.alert && recentCount > 0;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `shell-tab ${isActive ? 'is-active' : ''}`.trim()}
              onClick={closeDrawer}
            >
              <span className="shell-tab-icon">
                <Icon width={21} height={21} />
                {alert && <span className="shell-tab-dot" aria-hidden="true" />}
              </span>
              <span className="shell-tab-label">{item.label}</span>
              {alert && <span className="sr-only">({recentCount} new)</span>}
            </NavLink>
          );
        })}
        <button
          type="button"
          className={`shell-tab ${drawerOpen ? 'is-active' : ''}`.trim()}
          onClick={() => setDrawerOpen((open) => !open)}
          aria-expanded={drawerOpen}
          aria-controls="portal-sidebar"
        >
          <span className="shell-tab-icon">
            <MenuIcon width={21} height={21} />
          </span>
          <span className="shell-tab-label">Menu</span>
        </button>
      </nav>
    </div>
  );
}
