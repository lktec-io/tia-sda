import { useMemo, useState } from 'react';
import { deleteDoc, doc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import useRegistry from '../../hooks/useRegistry';
import useOfferings from '../../hooks/useOfferings';
import usePrintDocument from '../../hooks/usePrintDocument';
import Alert from '../../components/Alert';
import ConfirmDialog from '../../components/ConfirmDialog';
import SearchableSelect from '../../components/SearchableSelect';
import { OfferingReceipt, TreasuryLedgerReport } from '../../components/TreasuryPrint';
import { CheckIcon, DownloadIcon, FileIcon, SearchIcon, TrashIcon, WalletIcon } from '../../components/Icons';
import { PAYMENT_METHODS, SDA_OFFERING_TYPES, formatTZS, offeringTypeInfo } from '../../data/constants';
import {
  AMOUNT_MAX,
  AMOUNT_PRESETS,
  NOTE_MAX,
  OFFERINGS_COLLECTION,
  exportOfferingsCsv,
  formatGivingDate,
  getTreasuryError,
  groupDigits,
  parseAmount,
  parseDateId,
  recordOffering,
  summarizeOfferings,
  toDateId
} from '../../lib/treasury';
import '../../styles/leader.css';
import '../../styles/treasury.css';

const PERIODS = [
  { value: 'month', label: 'This month' },
  { value: 'year', label: 'This year' },
  { value: 'all', label: 'All time' }
];

/**
 * /leader/treasury — "Treasury / Hazina": the treasurer's recording console.
 * Select-first entry (member → category → method → amount), live ledger with period,
 * category and search filters, CSV/PDF export, per-receipt printing and guarded delete.
 */
export default function TreasuryManager() {
  const { currentUser, userProfile, isTreasurer } = useAuth();
  // Both live queries run only for the treasurer role (the route guard also enforces it).
  const { members, status: membersStatus } = useRegistry({ enabled: isTreasurer });
  const { items: offerings, status, error, loadedAt, retry } = useOfferings({ scope: 'all' });
  const { printDocument, printPortal, preparing } = usePrintDocument();

  // ---------- Entry form ----------
  const [memberLabel, setMemberLabel] = useState('');
  const [offeringType, setOfferingType] = useState('tithe');
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [givingDate, setGivingDate] = useState(() => toDateId(new Date()));
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formMsg, setFormMsg] = useState({ type: '', text: '' });

  // ---------- Ledger ----------
  const [period, setPeriod] = useState('month');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [ledgerMsg, setLedgerMsg] = useState({ type: '', text: '' });

  // Unique, human-readable labels for the searchable member picker.
  const { memberOptions, memberByLabel } = useMemo(() => {
    const sorted = [...members].sort((a, b) => (a.fullName || '').localeCompare(b.fullName || ''));
    const seen = new Map();
    const byLabel = new Map();
    sorted.forEach((m) => {
      const base = `${m.fullName || m.email || 'Unnamed'}${m.courseCode ? ` · ${m.courseCode}` : ''}`;
      const count = (seen.get(base) || 0) + 1;
      seen.set(base, count);
      const label = count > 1 ? `${base} (${m.email || m.id.slice(0, 6)})` : base;
      byLabel.set(label, m);
    });
    return { memberOptions: [...byLabel.keys()], memberByLabel: byLabel };
  }, [members]);

  const selectedMember = memberByLabel.get(memberLabel) || null;
  const amount = parseAmount(amountText);

  const addPreset = (value) => {
    const current = Number.isFinite(amount) ? amount : 0;
    setAmountText(groupDigits(Math.min(current + value, AMOUNT_MAX)));
  };

  const handleRecord = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!selectedMember) {
      setFormMsg({ type: 'error', text: 'Choose the member who gave this offering.' });
      return;
    }
    if (!Number.isInteger(amount) || amount <= 0) {
      setFormMsg({ type: 'error', text: 'Enter the amount in whole Tanzanian shillings (e.g. 5,000).' });
      return;
    }
    if (amount > AMOUNT_MAX) {
      setFormMsg({ type: 'error', text: `A single receipt cannot exceed ${formatTZS(AMOUNT_MAX)}.` });
      return;
    }
    if (!parseDateId(givingDate)) {
      setFormMsg({ type: 'error', text: 'Choose a valid giving date.' });
      return;
    }

    setSaving(true);
    setFormMsg({ type: 'info', text: 'Recording offering…' });
    try {
      const receiptNo = await recordOffering(
        {
          memberId: selectedMember.id,
          memberName: selectedMember.fullName || selectedMember.email || 'Member',
          offeringType,
          amount,
          paymentMethod,
          givingDate,
          note: note.trim()
        },
        { uid: currentUser.uid, name: userProfile?.fullName || 'Church Treasurer' }
      );
      setFormMsg({
        type: 'success',
        text: `${receiptNo} · ${formatTZS(amount)} ${offeringTypeInfo(offeringType).short} recorded for ${selectedMember.fullName}.`
      });
      // Same member often gives Zaka + Sadaka: keep member, date and method; clear the rest.
      setAmountText('');
      setNote('');
      setShowNote(false);
    } catch (err) {
      console.error('Record offering error:', err);
      setFormMsg({ type: 'error', text: getTreasuryError(err) });
    } finally {
      setSaving(false);
    }
  };

  // ---------- Ledger filtering ----------
  const periodItems = useMemo(() => {
    if (period === 'all' || !loadedAt) return offerings;
    const today = toDateId(new Date(loadedAt));
    const prefix = period === 'month' ? today.slice(0, 7) : today.slice(0, 4);
    return offerings.filter((o) => (o.givingDate || '').startsWith(prefix));
  }, [offerings, period, loadedAt]);

  const summary = useMemo(() => summarizeOfferings(periodItems), [periodItems]);

  const ledgerItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    return periodItems.filter(
      (o) =>
        (typeFilter === 'all' || o.offeringType === typeFilter) &&
        (!term ||
          [o.memberName, o.receiptNo, o.note, o.paymentMethod].filter(Boolean).some((v) => v.toLowerCase().includes(term)))
    );
  }, [periodItems, typeFilter, search]);
  const ledgerTotal = useMemo(() => ledgerItems.reduce((sum, o) => sum + (Number(o.amount) || 0), 0), [ledgerItems]);

  const periodLabel = PERIODS.find((p) => p.value === period)?.label || 'All time';
  const scopeLabel = `${periodLabel}${typeFilter !== 'all' ? ` · ${offeringTypeInfo(typeFilter).short}` : ''}${
    search.trim() ? ` · “${search.trim()}”` : ''
  } (${ledgerItems.length} receipts)`;

  const exportCsv = () => {
    const count = exportOfferingsCsv(ledgerItems);
    setLedgerMsg(count ? { type: 'success', text: `Exported ${count} receipt${count === 1 ? '' : 's'} to CSV.` } : { type: '', text: '' });
  };

  const exportPdf = () => {
    printDocument((onLogo, generatedAt) => (
      <TreasuryLedgerReport offerings={ledgerItems} scope={scopeLabel} generatedAt={generatedAt} onLogoSettled={onLogo} />
    ));
  };

  const printReceipt = (offering) => {
    printDocument((onLogo, generatedAt) => <OfferingReceipt offering={offering} generatedAt={generatedAt} onLogoSettled={onLogo} />);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, OFFERINGS_COLLECTION, toDelete.id));
      setLedgerMsg({ type: 'success', text: `Receipt ${toDelete.receiptNo} has been deleted.` });
    } catch (err) {
      console.error('Delete offering error:', err);
      setLedgerMsg({ type: 'error', text: getTreasuryError(err) });
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  };

  const maxCategory = Math.max(1, ...SDA_OFFERING_TYPES.map((t) => summary.byType[t.value] || 0));

  return (
    <div className="view treasury-view">
      <div className="view-head">
        <div>
          <h2>
            Treasury <span className="view-head-sw" lang="sw">/ Hazina</span>
          </h2>
          <p>Record Zaka and Sadaka in seconds. Every entry gets an official receipt number.</p>
        </div>
        <div className="live-pill">
          <span className="live-dot" />
          Live
        </div>
      </div>

      {/* ---------- Summary ---------- */}
      <div className="chip-row" role="group" aria-label="Summary period">
        {PERIODS.map((p) => (
          <button
            key={p.value}
            type="button"
            className={`chip ${period === p.value ? 'is-active' : ''}`}
            aria-pressed={period === p.value}
            onClick={() => setPeriod(p.value)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <section className="tr-metrics" aria-label="Treasury totals">
        <article className="tr-metric">
          <span>Total Tithe · Zaka</span>
          <strong className="font-mono">{status === 'ready' ? formatTZS(summary.tithe) : '—'}</strong>
        </article>
        <article className="tr-metric">
          <span>Total Offerings · Sadaka Zote</span>
          <strong className="font-mono">{status === 'ready' ? formatTZS(summary.offerings) : '—'}</strong>
        </article>
        <article className="tr-metric tr-metric-total">
          <span>Grand Total Collected</span>
          <strong className="font-mono">{status === 'ready' ? formatTZS(summary.total) : '—'}</strong>
          <small className="font-mono">{status === 'ready' ? `${summary.count} receipts · ${periodLabel}` : ''}</small>
        </article>
      </section>

      <div className="tr-grid">
        {/* ---------- Recording console ---------- */}
        <section className="panel tr-console" aria-labelledby="tr-record-title">
          <div className="panel-head">
            <h3 id="tr-record-title">
              <WalletIcon width={18} height={18} /> Record Offering
            </h3>
            <span className="badge">Rekodi Matoleo</span>
          </div>

          {formMsg.text && <Alert type={formMsg.type}>{formMsg.text}</Alert>}

          <form className="tr-form" onSubmit={handleRecord}>
            <div className="tr-field">
              <span className="tr-label" id="tr-member-label">1 · Member</span>
              <SearchableSelect
                id="tr-member"
                value={memberLabel}
                onChange={setMemberLabel}
                options={memberOptions}
                placeholder={membersStatus === 'loading' ? 'Loading members…' : 'Search a member by name or course'}
                searchPlaceholder="Type a name or course code…"
                emptyText="No member matches"
                searchThreshold={0}
              />
            </div>

            <fieldset className="tr-field">
              <legend className="tr-label">2 · Offering type</legend>
              <div className="tr-chips tr-chips-types">
                {SDA_OFFERING_TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    className={`tr-chip ${offeringType === t.value ? 'is-active' : ''}`}
                    style={{ '--chip-accent': t.color }}
                    aria-pressed={offeringType === t.value}
                    onClick={() => setOfferingType(t.value)}
                    title={t.label}
                  >
                    <i aria-hidden="true" />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="tr-field">
              <legend className="tr-label">3 · Payment method</legend>
              <div className="tr-chips">
                {PAYMENT_METHODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`tr-pill ${paymentMethod === m ? 'is-active' : ''}`}
                    aria-pressed={paymentMethod === m}
                    onClick={() => setPaymentMethod(m)}
                  >
                    <span>{m}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="tr-row">
              <label className="tr-field" htmlFor="tr-amount">
                <span className="tr-label">4 · Amount (TZS)</span>
                <span className="tr-amount">
                  <span className="tr-amount-prefix font-mono" aria-hidden="true">TZS</span>
                  <input
                    id="tr-amount"
                    className="font-mono"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="0"
                    value={amountText}
                    onChange={(e) => setAmountText(e.target.value.replace(/[^\d,]/g, ''))}
                    onBlur={() => Number.isFinite(amount) && setAmountText(groupDigits(amount))}
                    aria-describedby="tr-amount-presets"
                  />
                </span>
              </label>

              <label className="tr-field" htmlFor="tr-date">
                <span className="tr-label">Giving date</span>
                <input id="tr-date" type="date" className="font-mono" value={givingDate} onChange={(e) => setGivingDate(e.target.value)} required />
              </label>
            </div>

            <div className="tr-presets" id="tr-amount-presets" role="group" aria-label="Quick amounts (adds to the amount)">
              {AMOUNT_PRESETS.map((v) => (
                <button key={v} type="button" className="tr-preset font-mono" onClick={() => addPreset(v)}>
                  +{groupDigits(v)}
                </button>
              ))}
              {amountText && (
                <button type="button" className="tr-preset tr-preset-clear" onClick={() => setAmountText('')}>
                  Clear
                </button>
              )}
            </div>

            {showNote ? (
              <label className="tr-field" htmlFor="tr-note">
                <span className="tr-label">Reference (optional)</span>
                <input
                  id="tr-note"
                  type="text"
                  className="font-mono"
                  maxLength={NOTE_MAX}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. M-Pesa code QK7H2X9P1A"
                  autoFocus
                />
              </label>
            ) : (
              <button type="button" className="btn-link tr-note-toggle" onClick={() => setShowNote(true)}>
                + Add reference (e.g. M-Pesa code)
              </button>
            )}

            <div className="tr-submit">
              <span className="tr-submit-summary">
                {selectedMember && Number.isFinite(amount) && amount > 0 ? (
                  <>
                    <strong className="font-mono">{formatTZS(amount)}</strong> · {offeringTypeInfo(offeringType).short} ·{' '}
                    {selectedMember.fullName}
                  </>
                ) : (
                  'Pick a member and enter an amount.'
                )}
              </span>
              <button type="submit" className="btn btn-primary" disabled={saving || status !== 'ready'}>
                {saving ? <span className="spinner spinner-light" /> : <CheckIcon width={17} height={17} />}
                <span>{saving ? 'Recording…' : 'Record & Issue Receipt'}</span>
              </button>
            </div>
          </form>
        </section>

        {/* ---------- Category breakdown ---------- */}
        <section className="panel tr-breakdown" aria-labelledby="tr-breakdown-title">
          <div className="panel-head">
            <h3 id="tr-breakdown-title">By Category · {periodLabel}</h3>
          </div>
          <ul className="tr-bars">
            {SDA_OFFERING_TYPES.map((t) => {
              const value = summary.byType[t.value] || 0;
              return (
                <li key={t.value}>
                  <button
                    type="button"
                    className={`tr-bar-row ${typeFilter === t.value ? 'is-active' : ''}`}
                    aria-pressed={typeFilter === t.value}
                    onClick={() => setTypeFilter(typeFilter === t.value ? 'all' : t.value)}
                    title="Filter the ledger by this category"
                  >
                    <span className="tr-bar-label">{t.short}</span>
                    <span className="tr-bar-value font-mono">{formatTZS(value)}</span>
                    <span className="tr-bar-track" aria-hidden="true">
                      <span style={{ width: `${(value / maxCategory) * 100}%`, background: t.color }} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {/* ---------- Ledger ---------- */}
      <section className="panel" aria-labelledby="tr-ledger-title">
        <div className="panel-head">
          <h3 id="tr-ledger-title">
            <FileIcon width={18} height={18} /> Ledger · Daftari
          </h3>
          <span className="registry-count">
            {ledgerItems.length} receipts · {formatTZS(ledgerTotal)}
          </span>
        </div>

        <div className="list-toolbar tr-ledger-toolbar">
          <label className="toolbar-search">
            <SearchIcon width={17} height={17} />
            <span className="sr-only">Search the ledger</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search member, receipt no or reference…"
            />
          </label>
          <select
            className="tr-type-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="all">All categories</option>
            {SDA_OFFERING_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.short}</option>
            ))}
          </select>
          <div className="registry-exports">
            <button type="button" className="btn btn-outline btn-sm" onClick={exportPdf} disabled={!ledgerItems.length || preparing}>
              <FileIcon width={16} height={16} />
              <span>{preparing ? 'Preparing…' : 'Export PDF'}</span>
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={exportCsv} disabled={!ledgerItems.length}>
              <DownloadIcon width={16} height={16} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {ledgerMsg.text && <Alert type={ledgerMsg.type}>{ledgerMsg.text}</Alert>}

        {status === 'loading' && (
          <div className="panel-loading">
            <span className="spinner" />
            <span>Loading the ledger…</span>
          </div>
        )}

        {status === 'error' && (
          <Alert type="error">
            {getTreasuryError(error)}{' '}
            <button type="button" className="btn-link" onClick={retry}>Retry</button>
          </Alert>
        )}

        {status === 'ready' && ledgerItems.length === 0 && (
          <div className="empty-state">
            <WalletIcon width={26} height={26} />
            <p>{offerings.length === 0 ? 'No offerings recorded yet.' : 'No receipts match these filters.'}</p>
          </div>
        )}

        {status === 'ready' && ledgerItems.length > 0 && (
          <div className="table-wrap">
            <table className="data-table tr-table">
              <thead>
                <tr>
                  <th scope="col">Receipt</th>
                  <th scope="col">Member</th>
                  <th scope="col">Category</th>
                  <th scope="col">Method</th>
                  <th scope="col" className="num">Amount</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {ledgerItems.map((o) => {
                  const type = offeringTypeInfo(o.offeringType);
                  return (
                    <tr key={o.id}>
                      <td data-label="Receipt">
                        <span className="cell-stack">
                          <strong className="font-mono">{o.receiptNo}</strong>
                          <small className="font-mono">{formatGivingDate(o.givingDate)}</small>
                        </span>
                      </td>
                      <td data-label="Member">
                        <span className="cell-stack">
                          <strong>{o.memberName}</strong>
                          {o.note && <small className="font-mono">{o.note}</small>}
                        </span>
                      </td>
                      <td data-label="Category">
                        <span className="tr-type-tag" style={{ '--chip-accent': type.color }}>{type.short}</span>
                      </td>
                      <td data-label="Method">{o.paymentMethod}</td>
                      <td data-label="Amount" className="num">
                        <strong className="font-mono">{formatTZS(o.amount)}</strong>
                      </td>
                      <td data-label="Actions" className="cell-action">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => printReceipt(o)}
                            disabled={preparing}
                            aria-label={`Print receipt ${o.receiptNo}`}
                            title="Print / save receipt"
                          >
                            <FileIcon width={17} height={17} />
                            <span className="icon-btn-text">Receipt</span>
                          </button>
                          <button
                            type="button"
                            className="icon-btn icon-btn-danger"
                            onClick={() => setToDelete(o)}
                            aria-label={`Delete receipt ${o.receiptNo}`}
                            title="Delete receipt"
                          >
                            <TrashIcon width={17} height={17} />
                            <span className="icon-btn-text">Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {printPortal}

      <ConfirmDialog
        open={Boolean(toDelete)}
        danger
        busy={deleting}
        title="Delete this receipt?"
        message="The offering disappears from the ledger and from the member’s giving statement."
        detail={
          toDelete && (
            <>
              <strong className="font-mono">{toDelete.receiptNo} · {formatTZS(toDelete.amount)}</strong>
              <span>
                {toDelete.memberName} · {offeringTypeInfo(toDelete.offeringType).short} · {formatGivingDate(toDelete.givingDate)}
              </span>
              <small>Receipt numbers are never reused — the number will show as a gap in the sequence.</small>
            </>
          )
        }
        confirmLabel={deleting ? 'Deleting…' : 'Yes, delete receipt'}
        cancelLabel="No, keep it"
        onConfirm={confirmDelete}
        onCancel={() => !deleting && setToDelete(null)}
      />
    </div>
  );
}
