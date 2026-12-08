import { CheckIcon, ClockIcon, WalletIcon } from './Icons';
import { FEE_ANNUAL_TZS, FEE_PER_SEMESTER_TZS, feeStatusInfo } from '../data/constants';

const n = (amount) => Math.round(amount || 0).toLocaleString('en-US');

/**
 * Member-facing membership fee card (fintech style): amount paid of the annual
 * 5,000 TZS, a slim horizontal progress bar, and one pill per semester (Paid / Pending).
 */
export default function FeeTracker({ status }) {
  const info = feeStatusInfo(status);
  const percent = Math.min(100, Math.round((info.amount / FEE_ANNUAL_TZS) * 100));
  const semesters = [
    { label: 'Semester 1', paid: info.amount >= FEE_PER_SEMESTER_TZS },
    { label: 'Semester 2', paid: info.amount >= FEE_ANNUAL_TZS }
  ];

  return (
    <section className={`fee-card is-${info.value}`} aria-labelledby="fee-card-title">
      <header className="fee-card-head">
        <span className="fee-card-icon" aria-hidden="true">
          <WalletIcon width={18} height={18} />
        </span>
        <div className="fee-card-title">
          <h3 id="fee-card-title">Membership Fee</h3>
          <span lang="sw">Ada ya Uanachama</span>
        </div>
        <span className="fee-card-amount font-mono">
          {n(info.amount)} / {n(FEE_ANNUAL_TZS)} TZS
        </span>
      </header>

      <div
        className="fee-card-bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={FEE_ANNUAL_TZS}
        aria-valuenow={info.amount}
        aria-valuetext={`${n(info.amount)} of ${n(FEE_ANNUAL_TZS)} TZS paid (${percent}%)`}
      >
        <span style={{ width: `${percent}%` }} />
      </div>

      <p className="fee-card-status">
        <strong>{info.label}</strong>
        <span lang="sw"> · {info.sw}</span>
        <span className="font-mono"> · {percent}%</span>
      </p>

      <ul className="fee-steps">
        {semesters.map((semester) => (
          <li key={semester.label} className={`fee-step ${semester.paid ? 'is-paid' : 'is-pending'}`}>
            <span className="fee-step-icon" aria-hidden="true">
              {semester.paid ? <CheckIcon width={13} height={13} /> : <ClockIcon width={13} height={13} />}
            </span>
            <span className="fee-step-text">
              {semester.label}: <span className="font-mono">{n(FEE_PER_SEMESTER_TZS)} TZS</span>
            </span>
            <span className="fee-step-state">{semester.paid ? 'Paid' : 'Pending'}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
