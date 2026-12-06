import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BrandLogo from './BrandLogo';

const NAV_LINKS = [
  { href: '#announcements', label: 'Announcements' },
  { href: '#ministries', label: 'Choir & Ministries' },
  { href: '#visit', label: 'Visit Us' }
];

/**
 * Public site header: one calm, solid sticky bar — logo, "TIA SDA CHURCH", three
 * section links and compact actions. On phones the primary action (Join / My
 * Workspace) stays visible beside the menu button; everything else lives in the menu.
 */
export default function Navbar() {
  const { currentUser } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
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

  const primaryAction = isSignedIn ? (
    <Link to="/dashboard" className="btn btn-gold btn-sm navbar-cta" onClick={closeMenu}>
      <span>My Workspace</span>
    </Link>
  ) : (
    <Link to="/register" className="btn btn-gold btn-sm navbar-cta" onClick={closeMenu}>
      <span>Join</span>
    </Link>
  );

  return (
    <header className={`navbar navbar-v2 ${scrolled ? 'is-scrolled' : ''} ${open ? 'is-menu-open' : ''}`.trim()}>
      <div className="container navbar-inner">
        <Link to="/" className="navbar-brand" onClick={closeMenu} aria-label="TIA SDA Church — home">
          <BrandLogo />
          <span className="navbar-brand-text">
            <strong>TIA SDA CHURCH</strong>
          </span>
        </Link>

        <nav id="primary-nav" className={`navbar-menu ${open ? 'is-open' : ''}`} aria-label="Main">
          <ul className="navbar-links">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a href={link.href} onClick={closeMenu}>{link.label}</a>
              </li>
            ))}
          </ul>

          {!isSignedIn && (
            <Link to="/login" className="btn btn-outline-light btn-sm navbar-signin" onClick={closeMenu}>
              <span>Sign In</span>
            </Link>
          )}
        </nav>

        <div className="navbar-end">
          {primaryAction}

          {/* Three CSS bars that morph into an "X" when the menu is open. */}
          <button
            type="button"
            className={`navbar-toggle hamburger ${open ? 'is-open' : ''}`}
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-controls="primary-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            <span className="hamburger-box" aria-hidden="true">
              <span className="hamburger-bar hamburger-bar-top" />
              <span className="hamburger-bar hamburger-bar-mid" />
              <span className="hamburger-bar hamburger-bar-bot" />
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
