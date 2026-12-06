import { useEffect, useRef, useState } from 'react';

/**
 * Lightweight scroll reveal (native IntersectionObserver, zero dependencies).
 * Attach the returned ref to a page wrapper; every descendant with `data-reveal`
 * gets `.is-visible` the first time it scrolls into view. Stagger with
 * `style={{ '--reveal-i': n }}`. The wrapper gets `.reveal-ready` only once the
 * observer is running, so content never stays hidden if JavaScript or the API fails.
 * `deps` re-scans for elements rendered later (e.g. announcements after loading).
 */
export default function useScrollReveal(deps = []) {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const pending = [...root.querySelectorAll('[data-reveal]:not(.is-visible)')];
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!('IntersectionObserver' in window) || reduced) {
      pending.forEach((el) => el.classList.add('is-visible'));
      return undefined;
    }

    root.classList.add('reveal-ready');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }
    );
    pending.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- callers pass the values that add new elements
  }, deps);

  return rootRef;
}

/**
 * True once `ref` comes within `rootMargin` of the viewport (then stays true).
 * Used to defer heavy media (the choir video) until the visitor scrolls near it.
 */
export function useNearViewport(ref, rootMargin = '300px') {
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || near) return undefined;
    if (!('IntersectionObserver' in window)) {
      queueMicrotask(() => setNear(true));
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, rootMargin, near]);

  return near;
}
