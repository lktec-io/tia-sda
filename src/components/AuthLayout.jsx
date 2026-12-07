import { Link } from 'react-router-dom';
import BrandLogo from './BrandLogo';

/**
 * Split-screen shell for Login and Registration.
 * Desktop: deep sanctuary-navy panel on the left, crisp white form surface on the right.
 * Phones: the navy panel becomes a compact header and the form an elevated card.
 */
export default function AuthLayout({ title, message, verse, wide = false, children }) {
  return (
    <div className={`auth-page auth-split ${wide ? 'is-wide' : ''}`.trim()}>
      <aside className="auth-visual">
        <div className="auth-visual-inner">
          <Link to="/" className="auth-visual-brand" aria-label="TIA SDA Church — home">
            <BrandLogo className="logo-lg" />
            <span className="auth-visual-name">TIA SDA CHURCH • TUCASA MBEYA</span>
          </Link>
          <h1 className="auth-visual-title">{title}</h1>
          {message && <p className="auth-visual-message">{message}</p>}
          {verse && (
            <blockquote className="auth-visual-verse">
              {verse.text}
              <cite>{verse.ref}</cite>
            </blockquote>
          )}
        </div>
      </aside>

      <main className="auth-surface">
        <div className={`auth-card ${wide ? 'auth-card-wide' : ''}`.trim()}>{children}</div>
        <Link to="/" className="auth-back">Back to public website</Link>
      </main>
    </div>
  );
}
