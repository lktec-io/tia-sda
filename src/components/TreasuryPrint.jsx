import { LOGO_SRC } from './BrandLogo';
import { SDA_OFFERING_TYPES, formatTZS, offeringTypeInfo } from '../data/constants';
import { formatGivingDate, summarizeOfferings } from '../lib/treasury';
import '../styles/print.css';

const stamp = (ms) =>
  new Date(ms).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function PrintHeader({ title, meta, onLogoSettled }) {
  return (
    <header className="print-header">
      <img
        className="print-logo"
        src={LOGO_SRC}
        alt=""
        onLoad={onLogoSettled}
        onError={(e) => {
          e.currentTarget.style.display = 'none';
          onLogoSettled();
        }}
      />
      <p className="print-church">TIA SDA CHURCH · TUCASA TIA MBEYA</p>
      <h1 className="print-title">{title}</h1>
      {meta && <p className="print-meta">{meta}</p>}
    </header>
  );
}

/** Official single-offering receipt (A5 portrait). */
export function OfferingReceipt({ offering, generatedAt, onLogoSettled }) {
  const type = offeringTypeInfo(offering.offeringType);
  return (
    <article className="print-report print-receipt" aria-hidden="true">
      <PrintHeader title="Official Offering Receipt" meta="Risiti Rasmi ya Matoleo" onLogoSettled={onLogoSettled} />

      <div className="receipt-number">
        <span>Receipt No</span>
        <strong className="print-mono">{offering.receiptNo}</strong>
      </div>

      <dl className="receipt-lines">
        <div><dt>Received from</dt><dd>{offering.memberName}</dd></div>
        <div><dt>Giving date</dt><dd className="print-mono">{formatGivingDate(offering.givingDate, { long: true })}</dd></div>
        <div><dt>Category</dt><dd>{type.label}</dd></div>
        <div><dt>Payment method</dt><dd>{offering.paymentMethod}</dd></div>
        {offering.note && <div><dt>Reference</dt><dd className="print-mono">{offering.note}</dd></div>}
        <div><dt>Recorded by</dt><dd>{offering.recordedByName || 'Church Treasury'}</dd></div>
      </dl>

      <div className="receipt-amount">
        <span>Amount · Kiasi</span>
        <strong className="print-mono">{formatTZS(offering.amount)}</strong>
      </div>

      <p className="receipt-verse">
        “Bring all the tithes into the storehouse…” — Malachi 3:10
      </p>
      <footer className="print-footer">
        Generated {stamp(generatedAt)} from the TUCASA TIA Mbeya portal · Asante kwa uaminifu wako.
      </footer>
    </article>
  );
}

/** Member's full giving statement (A4 portrait). */
export function GivingStatement({ memberName, offerings, generatedAt, onLogoSettled }) {
  const summary = summarizeOfferings(offerings);
  const first = offerings[offerings.length - 1]?.givingDate;
  const last = offerings[0]?.givingDate;

  return (
    <article className="print-report print-portrait" aria-hidden="true">
      <PrintHeader
        title="Personal Giving Statement"
        meta={`${memberName} · ${first ? `${formatGivingDate(first)} – ${formatGivingDate(last)}` : 'No records'} · Generated ${stamp(generatedAt)}`}
        onLogoSettled={onLogoSettled}
      />

      <section className="print-summary">
        <div><span>Tithe returned</span><strong className="print-mono">{formatTZS(summary.tithe)}</strong></div>
        <div><span>Offerings given</span><strong className="print-mono">{formatTZS(summary.offerings)}</strong></div>
        <div><span>Total</span><strong className="print-mono">{formatTZS(summary.total)}</strong></div>
        <div><span>Receipts</span><strong className="print-mono">{summary.count}</strong></div>
      </section>

      <table className="print-table">
        <thead>
          <tr>
            <th>Receipt No</th>
            <th>Date</th>
            <th>Category</th>
            <th>Method</th>
            <th className="num">Amount</th>
          </tr>
        </thead>
        <tbody>
          {offerings.map((o) => (
            <tr key={o.id}>
              <td className="print-mono">{o.receiptNo}</td>
              <td className="print-mono">{formatGivingDate(o.givingDate)}</td>
              <td>{offeringTypeInfo(o.offeringType).short}</td>
              <td>{o.paymentMethod}</td>
              <td className="num print-mono">{formatTZS(o.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <footer className="print-footer">
        This statement lists offerings recorded by the TIA SDA Church treasury. Contact the treasurer about any missing receipt.
      </footer>
    </article>
  );
}

/** Treasurer ledger (A4 landscape) with a per-category breakdown. */
export function TreasuryLedgerReport({ offerings, scope, generatedAt, onLogoSettled }) {
  const summary = summarizeOfferings(offerings);
  return (
    <article className="print-report" aria-hidden="true">
      <PrintHeader title="Treasury Ledger · Daftari la Hazina" meta={`${scope} · Generated ${stamp(generatedAt)}`} onLogoSettled={onLogoSettled} />

      <section className="print-summary">
        <div><span>Tithe (Zaka)</span><strong className="print-mono">{formatTZS(summary.tithe)}</strong></div>
        <div><span>Offerings (Sadaka)</span><strong className="print-mono">{formatTZS(summary.offerings)}</strong></div>
        <div><span>Grand total</span><strong className="print-mono">{formatTZS(summary.total)}</strong></div>
        <div><span>Receipts</span><strong className="print-mono">{summary.count}</strong></div>
      </section>

      <section className="print-summary print-breakdown">
        {SDA_OFFERING_TYPES.filter((t) => summary.byType[t.value]).map((t) => (
          <div key={t.value}>
            <span>{t.short}</span>
            <strong className="print-mono">{formatTZS(summary.byType[t.value])}</strong>
          </div>
        ))}
      </section>

      <table className="print-table">
        <thead>
          <tr>
            <th>Receipt No</th>
            <th>Date</th>
            <th>Member</th>
            <th>Category</th>
            <th>Method</th>
            <th>Reference</th>
            <th className="num">Amount</th>
          </tr>
        </thead>
        <tbody>
          {offerings.map((o) => (
            <tr key={o.id}>
              <td className="print-mono">{o.receiptNo}</td>
              <td className="print-mono">{formatGivingDate(o.givingDate)}</td>
              <td>{o.memberName}</td>
              <td>{offeringTypeInfo(o.offeringType).short}</td>
              <td>{o.paymentMethod}</td>
              <td className="print-mono">{o.note || ''}</td>
              <td className="num print-mono">{formatTZS(o.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <footer className="print-footer">TIA SDA Church treasury records · Confidential — for church leadership only.</footer>
    </article>
  );
}
