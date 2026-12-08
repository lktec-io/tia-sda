import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from './BrandLogo';
import { studentPhotos } from '../data/siteContent';

const PHOTO_INTERVAL_MS = 7000;

/**
 * Full-screen backdrop of real TUCASA student photos, cross-fading slowly under a
 * deep navy tint. Fixed to the viewport, so a long form scrolls over a still photo.
 * Only the current and the next photo are given a source (one download at a time);
 * visitors who prefer reduced motion get the first photo, standing still.
 */
function AuthBackdrop({ photos }) {
  const [active, setActive] = useState(0);
  const [animated] = useState(
    () => photos.length > 1 && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (!animated) return undefined;
    const timer = setInterval(() => setActive((i) => (i + 1) % photos.length), PHOTO_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [animated, photos.length]);

  const next = (active + 1) % photos.length;
  return (
    <div className="auth-backdrop" aria-hidden="true">
      {photos.map((src, index) => (
        <span
          key={src}
          className={`auth-photo ${index === active ? 'is-active' : ''}`.trim()}
          style={index === active || index === next ? { backgroundImage: `url('${src}')` } : undefined}
        />
      ))}
      <span className="auth-tint" />
    </div>
  );
}

/**
 * Shell for Login and Registration: student-photo backdrop, a welcome column on the
 * left (wide screens) and an elevated frosted-glass form card with the circular logo
 * badge — right-aligned on desktop, centred on phones.
 */
export default function AuthLayout({ title, message, verse, wide = false, children }) {
  return (
    <div className={`auth-page ${wide ? 'is-wide' : ''}`.trim()}>
      <AuthBackdrop photos={studentPhotos} />

      <div className="auth-shell">
        <aside className="auth-intro">
          <Link to="/" className="auth-intro-brand" aria-label="TIA SDA Church — home">
            <span className="auth-intro-name">TIA SDA CHURCH • TUCASA MBEYA</span>
          </Link>
          {/* The card's own heading is the page <h1>; this is the welcome line. */}
          <p className="auth-intro-title">{title}</p>
          {message && <p className="auth-intro-message">{message}</p>}
          {verse && (
            <blockquote className="auth-intro-verse">
              {verse.text}
              <cite className="font-mono">{verse.ref}</cite>
            </blockquote>
          )}
        </aside>

        <main className="auth-main">
          <div className={`auth-card ${wide ? 'auth-card-wide' : ''}`.trim()}>
            <Link to="/" className="auth-card-logo" aria-label="TIA SDA Church — public website">
              <BrandLogo />
            </Link>
            {children}
          </div>
          <Link to="/" className="auth-back">
            ← Back to public website
          </Link>
        </main>
      </div>
    </div>
  );
}
