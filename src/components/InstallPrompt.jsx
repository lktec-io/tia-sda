import { useEffect, useState, useSyncExternalStore } from 'react';
import { canPromptInstall, isIosSafari, isStandalone, promptInstall, subscribeInstall } from '../lib/pwa';
import { CloseIcon, DownloadIcon } from './Icons';

const SHOW_DELAY_MS = 1500;

// iOS Share glyph (square with an up arrow), drawn inline for the instructions.
function ShareGlyph() {
  return (
    <svg className="install-share" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M8 7l4-4 4 4" />
      <path d="M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" />
    </svg>
  );
}

/**
 * Smart install card (bottom floating sheet).
 * - Never shown inside the installed app (display-mode: standalone).
 * - Android / desktop Chrome & Edge: appears once the browser offers installation
 *   (beforeinstallprompt) → "Install Now" opens the native dialog.
 * - iPhone / iPad Safari (no install event): shows "Tap Share → Add to Home Screen".
 * - "Not now" hides it for this page session only (React state): after a refresh or a
 *   new visit it comes back until the app is installed.
 */
export default function InstallPrompt() {
  const installable = useSyncExternalStore(subscribeInstall, canPromptInstall, () => false);
  const [hidden, setHidden] = useState(true);
  const [ios] = useState(() => !isStandalone() && isIosSafari());

  // Decide visibility after a short delay (reads the display mode outside render).
  useEffect(() => {
    const timer = setTimeout(() => setHidden(isStandalone()), SHOW_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  if (hidden || (!installable && !ios)) return null;

  const dismiss = () => setHidden(true);

  const install = async () => {
    await promptInstall();
    setHidden(true);
  };

  return (
    <aside className="install-card install-toast" role="dialog" aria-modal="false" aria-labelledby="install-title" aria-describedby="install-desc">
      <button type="button" className="install-card-x" onClick={dismiss} aria-label="Dismiss install prompt">
        <CloseIcon width={16} height={16} />
      </button>

      <div className="install-card-head">
        <span className="install-card-badge" aria-hidden="true">
          <img src="/logo.png" alt="" className="install-card-logo" width="44" height="44" decoding="async" />
        </span>
        <div className="install-card-text">
          <strong id="install-title">Install TIA SDA App</strong>
          <span id="install-desc">Quick access to announcements, roster &amp; giving receipts</span>
        </div>
      </div>

      {installable ? (
        <div className="install-card-actions">
          <button type="button" className="btn btn-gold install-card-primary" onClick={install}>
            <DownloadIcon width={16} height={16} />
            <span>Install App</span>
          </button>
          <button type="button" className="install-card-later" onClick={dismiss}>
            Not now
          </button>
        </div>
      ) : (
        <div className="install-card-ios">
          <ol>
            <li>
              Tap <ShareGlyph /> <strong>Share</strong> in Safari’s toolbar
            </li>
            <li>
              Choose <strong>Add to Home Screen</strong>
            </li>
          </ol>
          <button type="button" className="install-card-later" onClick={dismiss}>
            Not now
          </button>
        </div>
      )}
    </aside>
  );
}
