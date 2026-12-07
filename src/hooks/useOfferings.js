import { useCallback, useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { OFFERINGS_COLLECTION, byGivingDateDesc } from '../lib/treasury';
import { logFirestoreError } from '../utils/logFirestoreError';

/**
 * Live offerings ledger.
 * - scope 'all'  (treasurer console): every receipt — treasurer only (not even leaders).
 * - scope 'mine' (My Giving): only receipts where memberId == the signed-in user,
 *   the exact filter the security rules require for members.
 * Sorted by givingDate (newest first) on the client, so no composite index is needed.
 * `loadedAt` is the device clock at the latest snapshot (for "this month" filters).
 */
export default function useOfferings({ scope = 'mine' } = {}) {
  const { currentUser, isTreasurer } = useAuth();
  // The full ledger is only ever requested by the treasurer; everyone else (including
  // leaders) can only run the private memberId == uid query.
  const allowed = scope === 'mine' || isTreasurer;
  const uid = allowed ? currentUser?.uid ?? null : null;
  const [reloadKey, setReloadKey] = useState(0);
  const key = `${scope}:${uid}:${reloadKey}`;
  const [state, setState] = useState({ items: [], status: 'loading', error: null, loadedAt: null, key });

  if (state.key !== key) {
    setState({ items: [], status: 'loading', error: null, loadedAt: null, key });
  }

  useEffect(() => {
    if (!uid) return undefined;
    const subKey = `${scope}:${uid}:${reloadKey}`;

    const fail = (error) => {
      logFirestoreError('Offerings ledger', error, { query: OFFERINGS_COLLECTION, scope, uid });
      setState({ items: [], status: 'error', error, loadedAt: Date.now(), key: subKey });
    };

    let unsubscribe = () => {};
    try {
      const ref = collection(db, OFFERINGS_COLLECTION);
      const ledgerQuery = scope === 'all' ? ref : query(ref, where('memberId', '==', uid));
      unsubscribe = onSnapshot(
        ledgerQuery,
        (snapshot) => {
          const items = snapshot.docs
            .map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))
            .sort(byGivingDateDesc);
          setState({ items, status: 'ready', error: null, loadedAt: Date.now(), key: subKey });
        },
        fail
      );
    } catch (error) {
      queueMicrotask(() => fail(error));
    }

    return () => unsubscribe();
  }, [scope, uid, reloadKey]);

  const retry = useCallback(() => setReloadKey((n) => n + 1), []);

  if (!allowed) {
    return { items: [], status: 'error', error: { code: 'permission-denied' }, loadedAt: null, retry };
  }
  return { ...state, retry };
}
