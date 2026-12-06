// SDA Treasury & Stewardship Engine (Mfumo wa Mhazini wa Kisabato): shared model.
//
// Storage:
//   offerings/{receiptNo}          one document per receipt, id = receipt number
//   counters/offerings-{YYYY}      { year, last } — receipt sequence for the year
// A receipt is created in one transaction with its counter increment, so two
// treasurers recording at the same moment can never receive the same number.
// Receipts are never edited (rules forbid updates): mistakes are deleted and re-recorded.
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { offeringTypeInfo } from '../data/constants';
import { buildCsv, downloadCsv } from '../utils/csv';

export const OFFERINGS_COLLECTION = 'offerings';
export const AMOUNT_MAX = 100000000; // 100,000,000 TZS per receipt (sanity cap, mirrored in rules)
export const NOTE_MAX = 80;
export const AMOUNT_PRESETS = [1000, 2000, 5000, 10000, 20000];

const pad = (n, size = 2) => String(n).padStart(size, '0');

/** "2026-12-06" for a Date in local time. */
export const toDateId = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** "YYYY-MM-DD" → local Date at noon (DST-safe), or null. */
export const parseDateId = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
  return date.getDate() === Number(match[3]) ? date : null;
};

export const formatGivingDate = (value, { long = false } = {}) => {
  const date = parseDateId(value);
  if (!date) return '—';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: long ? 'long' : 'short', year: 'numeric' });
};

/** "TIA-2026-0042" */
export const formatReceiptNo = (year, sequence) => `TIA-${year}-${pad(sequence, 4)}`;

/** Whole-shilling amount from user input ("5,000" / "5000"), or NaN. */
export const parseAmount = (text) => {
  const digits = String(text ?? '').replace(/[,\s]/g, '');
  return /^\d+$/.test(digits) ? Number(digits) : NaN;
};

/** "5,000" for display inside inputs. */
export const groupDigits = (value) => (Number.isFinite(value) ? value.toLocaleString('en-US') : '');

/**
 * Records one offering and returns its receipt number.
 * entry: { memberId, memberName, offeringType, amount, paymentMethod, givingDate, note }
 */
export async function recordOffering(entry, recorder) {
  const year = Number(entry.givingDate.slice(0, 4));
  const counterRef = doc(db, 'counters', `offerings-${year}`);
  const type = offeringTypeInfo(entry.offeringType);

  return runTransaction(db, async (tx) => {
    const counter = await tx.get(counterRef);
    const last = counter.exists() ? Number(counter.data().last) || 0 : 0;
    const sequence = last + 1;
    const receiptNo = formatReceiptNo(year, sequence);

    tx.set(counterRef, { year, last: sequence });
    tx.set(doc(db, OFFERINGS_COLLECTION, receiptNo), {
      receiptNo,
      memberId: entry.memberId,
      memberName: entry.memberName,
      offeringType: type.value,
      offeringLabel: type.label,
      amount: entry.amount,
      paymentMethod: entry.paymentMethod,
      givingDate: entry.givingDate,
      ...(entry.note ? { note: entry.note } : {}),
      recordedBy: recorder.uid,
      recordedByName: recorder.name,
      createdAt: serverTimestamp()
    });
    return receiptNo;
  });
}

/** Newest giving date first, then newest receipt first within a day. */
export const byGivingDateDesc = (a, b) =>
  (b.givingDate || '').localeCompare(a.givingDate || '') || (b.receiptNo || '').localeCompare(a.receiptNo || '');

/** { tithe, offerings, total, count, byType: { [type]: amount } } */
export function summarizeOfferings(items) {
  const byType = {};
  let tithe = 0;
  let offerings = 0;
  items.forEach((item) => {
    const amount = Number(item.amount) || 0;
    byType[item.offeringType] = (byType[item.offeringType] || 0) + amount;
    if (offeringTypeInfo(item.offeringType).group === 'tithe') tithe += amount;
    else offerings += amount;
  });
  return { tithe, offerings, total: tithe + offerings, count: items.length, byType };
}

export const OFFERING_CSV_COLUMNS = [
  { header: 'Receipt No', value: (o) => o.receiptNo },
  { header: 'Giving Date', value: (o) => o.givingDate },
  { header: 'Member', value: (o) => o.memberName },
  { header: 'Category', value: (o) => offeringTypeInfo(o.offeringType).label },
  { header: 'Payment Method', value: (o) => o.paymentMethod },
  { header: 'Amount (TZS)', value: (o) => o.amount },
  { header: 'Reference / Note', value: (o) => o.note || '' },
  { header: 'Recorded By', value: (o) => o.recordedByName || '' }
];

export function exportOfferingsCsv(items, filename = 'tucasa-treasury-ledger') {
  if (!items.length) return 0;
  const stamp = new Date().toISOString().slice(0, 10);
  downloadCsv(`${filename}-${stamp}.csv`, buildCsv(items, OFFERING_CSV_COLUMNS));
  return items.length;
}

export const getTreasuryError = (error) => {
  switch (error?.code) {
    case 'permission-denied':
      return 'Permission denied. Check that the latest firestore.rules (with the treasury rules) are deployed.';
    case 'unavailable':
      return 'Connection lost. Please check your internet and try again.';
    case 'aborted':
      return 'Another receipt was being recorded at the same moment. Please press Record again.';
    default:
      return 'Something went wrong with the treasury records. Please try again.';
  }
};
