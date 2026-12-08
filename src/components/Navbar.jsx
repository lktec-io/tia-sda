import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BrandLogo from './BrandLogo';
import { SearchIcon } from './Icons';
import { topBarNotices } from '../data/siteContent';

const NAV_LINKS = [
  { href: '#announcements', label: 'Announcements' },
  { href: '#choir', label: 'Choir' },
  { href: '#ministries', label: 'Ministries' },
  { href: '#visit', label: 'Visit Us' }
];

const NOTICE_INTERVAL_MS = 4500;

// "MON, JAN 12" — computed once per visit (never during render).
const todayPill = () =>
  new Date()
    .toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    .toUpperCase();

/**
 * Live scripture / announcement strip: every notice shares one grid cell and the
 * active one cross-fades in (opacity + transform only). Screen readers get the
 * whole list once instead of a changing live region.
 */
function NoticeRotator({ items }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (items.length < 2) return undefined;
    const timer = setInterval(() => setActive((i) => (i + 1) % items.length), NOTICE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [items.length]);

  return (
    <div className="notice">
      <span className="notice-live font-mono">
        <span className="notice-dot" aria-hidden="true" />
        LIVE
      </span>
      <ul className="notice-list" aria-label="Church notices">
        {items.map((item, index) => (
          <li key={item} className={index === active ? 'is-active' : ''} aria-hidden={index !== active}>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Public site header: a slim top strip (live notices, quick links, date pill) over
 * a sticky frosted bar (logo, section links, search, Login + Register). On phones the
 * primary action stays beside the menu button; everything else lives in the menu.
 */
export default function Navbar() {
  const { currentUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [today] = useState(todayPill);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Esc closes the mobile menu.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const closeMenu = () => setOpen(false);
  const isSignedIn = Boolean(currentUser);

  // Jump to the announcement feed and put the cursor in its search box.
  const openSearch = () => {
    closeMenu();
    document.getElementById('announcements')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => document.getElementById('feed-search')?.focus({ preventScroll: true }), 450);
  };

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''} ${open ? 'is-menu-open' : ''}`.trim()}>
      <div className="topbar">
        <div className="container topbar-inner">
          <NoticeRotator items={topBarNotices} />
          <div className="topbar-end">
            <nav className="topbar-links" aria-label="Quick links">
              <a href="#announcements">Habari Mpya</a>
              <a href="#visit">Find Us</a>
            </nav>
            <span className="date-pill font-mono" aria-label={`Today, ${today}`}>
              {today}
            </span>
          </div>
        </div>
      </div>

      <div className="navbar">
        <div className="container navbar-inner">
          <Link to="/" className="navbar-brand" onClick={closeMenu} aria-label="TIA SDA Church — home">
            <BrandLogo />
            <span className="navbar-brand-text">
              <strong>TIA SDA CHURCH</strong>
              <small>TUCASA TIA Mbeya</small>
            </span>
          </Link>

          <nav id="primary-nav" className={`navbar-menu ${open ? 'is-open' : ''}`} aria-label="Main">
            <ul className="navbar-links">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <a href={link.href} onClick={closeMenu}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>

            {/* Phone menu only (hidden on desktop, where .navbar-actions shows them). */}
            <div className="navbar-menu-actions">
              {isSignedIn ? (
                <Link to="/dashboard" className="btn btn-primary btn-sm" onClick={closeMenu}>
                  <span>My Workspace</span>
                </Link>
              ) : (
                <>
                  <Link to="/login" className="btn btn-light btn-sm" onClick={closeMenu}>
                    <span>Login</span>
                  </Link>
                  <Link to="/register" className="btn btn-primary btn-sm" onClick={closeMenu}>
                    <span>Register</span>
                  </Link>
                </>
              )}
            </div>
          </nav>

          <div className="navbar-end">
            <button type="button" className="navbar-search" onClick={openSearch} aria-label="Search announcements">
              <SearchIcon width={18} height={18} />
            </button>

            {/* Desktop: Login + Register beside search. Phones: one compact primary action. */}
            <div className="navbar-actions">
              {isSignedIn ? (
                <Link to="/dashboard" className="btn btn-primary btn-sm">
                  <span>My Workspace</span>
                </Link>
              ) : (
                <>
                  <Link to="/login" className="btn btn-light btn-sm">
                    <span>Login</span>
                  </Link>
                  <Link to="/register" className="btn btn-primary btn-sm">
                    <span>Register</span>
                  </Link>
                </>
              )}
            </div>

            <Link
              to={isSignedIn ? '/dashboard' : '/register'}
              className="btn btn-primary btn-sm navbar-cta"
              onClick={closeMenu}
            >
              <span>{isSignedIn ? 'Workspace' : 'Register'}</span>
            </Link>

            {/* Three bars that morph into an "X" when the menu is open. */}
            <button
              type="button"
              className={`navbar-toggle ${open ? 'is-open' : ''}`}
              onClick={() => setOpen((prev) => !prev)}
              aria-expanded={open}
              aria-controls="primary-nav"
              aria-label={open ? 'Close menu' : 'Open menu'}
            >
              <span className="hamburger-box" aria-hidden="true">
                <span className="hamburger-bar" />
                <span className="hamburger-bar" />
                <span className="hamburger-bar" />
              </span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
