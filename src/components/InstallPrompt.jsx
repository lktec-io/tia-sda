import { useEffect, useState, useSyncExternalStore } from 'react';
import { canPromptInstall, isIosSafari, isStandalone, promptInstall, subscribeInstall } from '../lib/pwa';
import { CloseIcon, DownloadIcon } from './Icons';

const DISMISS_KEY = 'tucasa:install-dismissed';
const DISMISS_DAYS = 14;

const wasDismissedRecently = () => {
  try {
    const at = Number(window.localStorage.getItem(DISMISS_KEY));
    return Boolean(at) && Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
};

const rememberDismissal = () => {
  try {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // Storage blocked: the bar simply reappears next visit.
  }
};

/**
 * Slim, dismissible "Install App / Pakua App" bar.
 * - Android / desktop Chrome & Edge: appears when the browser fires beforeinstallprompt.
 * - iPhone / iPad Safari (no install event): shows the Share → Add to Home Screen tip.
 * Hidden when already running as an installed app, and for 14 days after "Not now".
 */
export default function InstallPrompt() {
  const installable = useSyncExternalStore(subscribeInstall, canPromptInstall, () => false);
  const [hidden, setHidden] = useState(true);
  const [ios] = useState(() => !isStandalone() && isIosSafari());

  // Decide visibility once on mount (reads storage / display mode, not during render).
  useEffect(() => {
    const timer = setTimeout(() => setHidden(isStandalone() || wasDismissedRecently()), 1200);
    return () => clearTimeout(timer);
  }, []);

  if (hidden || (!installable && !ios)) return null;

  const dismiss = () => {
    rememberDismissal();
    setHidden(true);
  };

  const install = async () => {
    const outcome = await promptInstall();
    if (outcome !== 'accepted') rememberDismissal();
    setHidden(true);
  };

  return (
    <div className="install-bar" role="region" aria-label="Install the TIA SDA Church app">
      <img src="/logo.png" alt="" className="install-bar-logo" width="40" height="40" />
      <div className="install-bar-text">
        <strong>
          Install App <span lang="sw">/ Pakua App</span>
        </strong>
        <small>
          {installable
            ? 'Open the portal from your home screen, like a banking app.'
            : 'Tap Share, then “Add to Home Screen”.'}
        </small>
      </div>
      {installable && (
        <button type="button" className="btn btn-gold btn-sm install-bar-cta" onClick={install}>
          <DownloadIcon width={15} height={15} />
          <span>Install</span>
        </button>
      )}
      <button type="button" className="install-bar-close" onClick={dismiss} aria-label="Not now">
        <CloseIcon width={16} height={16} />
      </button>
    </div>
  );
}
