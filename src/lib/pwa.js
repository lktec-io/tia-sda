// PWA plumbing: service-worker registration + the deferred "install app" prompt.
// Imported once from main.jsx so `beforeinstallprompt` is captured even if it fires
// before React has mounted the InstallPrompt bar.

let deferredPrompt = null;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;

// iPhone/iPad Safari never fires beforeinstallprompt; it installs via Share → Add to Home Screen.
export const isIosSafari = () => {
  const ua = window.navigator.userAgent || '';
  const iOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
  return iOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
};

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault(); // we show our own bar instead of the mini-infobar
  deferredPrompt = event;
  notify();
});

window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  notify();
});

export const canPromptInstall = () => Boolean(deferredPrompt);

export const subscribeInstall = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** Shows the browser's install dialog. Resolves 'accepted' | 'dismissed' | 'unavailable'. */
export async function promptInstall() {
  if (!deferredPrompt) return 'unavailable';
  const event = deferredPrompt;
  deferredPrompt = null; // a prompt event can only be used once
  notify();
  event.prompt();
  const { outcome } = await event.userChoice;
  return outcome;
}

/** Registers /sw.js in production builds only (dev keeps Vite HMR untouched). */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('Service worker registration failed:', error);
    });
  });
}
