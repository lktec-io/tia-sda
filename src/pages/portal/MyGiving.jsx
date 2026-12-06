import { useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import useOfferings from '../../hooks/useOfferings';
import usePrintDocument from '../../hooks/usePrintDocument';
import Alert from '../../components/Alert';
import { GivingStatement, OfferingReceipt } from '../../components/TreasuryPrint';
import { DownloadIcon, FileIcon, LockIcon, WalletIcon } from '../../components/Icons';
import { SDA_OFFERING_TYPES, formatTZS, offeringTypeInfo } from '../../data/constants';
import { formatGivingDate, getTreasuryError, summarizeOfferings } from '../../lib/treasury';
import '../../styles/treasury.css';

/**
 * /dashboard/giving — "My Giving / Matoleo Yangu".
 * Strictly private: reads only offerings whose memberId is the signed-in user (the
 * security rules reject any other query). Each record can be printed / saved as an
 * official receipt, and the whole history as a statement PDF.
 */
export default function MyGiving() {
  const { userProfile, currentUser } = useAuth();
  const { items, status, error, retry } = useOfferings({ scope: 'mine' });
  const { printDocument, printPortal, preparing } = usePrintDocument();
  const [typeFilter, setTypeFilter] = useState('all');

  const summary = useMemo(() => summarizeOfferings(items), [items]);
  const shown = useMemo(
    () => (typeFilter === 'all' ? items : items.filter((o) => o.offeringType === typeFilter)),
    [items, typeFilter]
  );
  const typesPresent = SDA_OFFERING_TYPES.filter((t) => summary.byType[t.value]);
  const memberName = userProfile?.fullName || currentUser?.email || 'Member';

  const printReceipt = (offering) => {
    printDocument((onLogo, generatedAt) => <OfferingReceipt offering={offering} generatedAt={generatedAt} onLogoSettled={onLogo} />);
  };

  const printStatement = () => {
    printDocument((onLogo, generatedAt) => (
      <GivingStatement memberName={memberName} offerings={items} generatedAt={generatedAt} onLogoSettled={onLogo} />
    ));
  };

  return (
    <div className="view giving-view">
      <div className="view-head">
        <div>
          <h2>
            My Giving <span className="view-head-sw" lang="sw">/ Matoleo Yangu</span>
          </h2>
          <p>Your tithes and offerings as recorded by the church treasury.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={printStatement} disabled={!items.length || preparing}>
          <DownloadIcon width={16} height={16} />
          <span>{preparing ? 'Preparing…' : 'Download Full Statement PDF'}</span>
        </button>
      </div>

      <p className="giving-privacy">
        <LockIcon width={15} height={15} />
        Private to you. Only you and the church treasury leadership can see these records.
      </p>

      <section className="tr-metrics" aria-label="My giving totals">
        <article className="tr-metric">
          <span>Total Tithe Returned · Zaka</span>
          <strong className="font-mono">{status === 'ready' ? formatTZS(summary.tithe) : '—'}</strong>
        </article>
        <article className="tr-metric">
          <span>Total Offerings Given · Sadaka</span>
          <strong className="font-mono">{status === 'ready' ? formatTZS(summary.offerings) : '—'}</strong>
        </article>
        <article className="tr-metric tr-metric-total">
          <span>Total Receipts</span>
          <strong className="font-mono">{status === 'ready' ? summary.count : '—'}</strong>
          <small className="font-mono">{status === 'ready' ? `${formatTZS(summary.total)} in total` : ''}</small>
        </article>
      </section>

      {status === 'loading' && (
        <div className="panel panel-loading">
          <span className="spinner" />
          <span>Loading your giving history…</span>
        </div>
      )}

      {status === 'error' && (
        <Alert type="error">
          {getTreasuryError(error)}{' '}
          <button type="button" className="btn-link" onClick={retry}>Retry</button>
        </Alert>
      )}

      {status === 'ready' && items.length === 0 && (
        <div className="panel empty-state">
          <WalletIcon width={28} height={28} />
          <p>
            No offerings have been recorded for you yet. When you give through the church treasurer, each receipt will
            appear here.
          </p>
        </div>
      )}

      {status === 'ready' && items.length > 0 && (
        <section className="panel" aria-labelledby="giving-history-title">
          <div className="panel-head">
            <h3 id="giving-history-title">Transaction History</h3>
            <span className="registry-count">{shown.length} receipts</span>
          </div>

          {typesPresent.length > 1 && (
            <div className="chip-row giving-filters" role="group" aria-label="Filter by category">
              <button
                type="button"
                className={`chip ${typeFilter === 'all' ? 'is-active' : ''}`}
                aria-pressed={typeFilter === 'all'}
                onClick={() => setTypeFilter('all')}
              >
                All
              </button>
              {typesPresent.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  className={`chip ${typeFilter === t.value ? 'is-active' : ''}`}
                  aria-pressed={typeFilter === t.value}
                  onClick={() => setTypeFilter(t.value)}
                >
                  {t.short}
                </button>
              ))}
            </div>
          )}

          <ul className="txn-list">
            {shown.map((o) => {
              const type = offeringTypeInfo(o.offeringType);
              return (
                <li key={o.id} className="txn" style={{ '--chip-accent': type.color }}>
                  <span className="txn-icon" aria-hidden="true">
                    <WalletIcon width={18} height={18} />
                  </span>
                  <div className="txn-main">
                    <strong className="txn-title">{type.label}</strong>
                    <span className="txn-meta">
                      <span className="font-mono">{o.receiptNo}</span>
                      <span aria-hidden="true">·</span>
                      <time className="font-mono" dateTime={o.givingDate}>{formatGivingDate(o.givingDate)}</time>
                      <span aria-hidden="true">·</span>
                      <span>{o.paymentMethod}</span>
                    </span>
                  </div>
                  <div className="txn-end">
                    <strong className="txn-amount font-mono">{formatTZS(o.amount)}</strong>
                    <button
                      type="button"
                      className="btn-link txn-print"
                      onClick={() => printReceipt(o)}
                      disabled={preparing}
                      aria-label={`Print or save receipt ${o.receiptNo}`}
                    >
                      <FileIcon width={14} height={14} />
                      <span>Print / Save Receipt</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {printPortal}
    </div>
  );
}
