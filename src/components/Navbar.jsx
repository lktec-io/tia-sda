import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BrandLogo from './BrandLogo';

/**
 * Minimal public header (mobile-first): the logo + "TIA SDA CHURCH" on the left,
 * two compact 9px buttons on the right — "Join" (registration) and "Workspace"
 * (the portal; signed-out visitors are sent to Login by the route guard).
 */
export default function Navbar() {
  const { currentUser } = useAuth();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`.trim()}>
      <div className="container navbar-inner">
        <Link to="/" className="navbar-brand" aria-label="TIA SDA Church — home">
          <BrandLogo />
          <span className="navbar-brand-text">TIA SDA CHURCH</span>
        </Link>

        <nav className="navbar-actions" aria-label="Account">
          {!currentUser && (
            <Link to="/register" className="btn btn-outline btn-sm navbar-btn">
              <span>Join</span>
            </Link>
          )}
          <Link to={currentUser ? '/dashboard' : '/login'} className="btn btn-primary btn-sm navbar-btn">
            <span>Workspace</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
