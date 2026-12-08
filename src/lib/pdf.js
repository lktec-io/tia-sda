// Direct PDF downloads (no print dialog) for every report in the portal:
//   • Leader Member Registry      → exportRegistryPdf
//   • Treasurer Ledger            → exportTreasuryLedgerPdf
//   • Member Giving Statement     → exportGivingStatementPdf
//   • Individual Offering Receipt → exportOfferingReceiptPdf
// jsPDF + jspdf-autotable are imported on demand, so they never weigh down the
// first page load. Each file carries the church header, the /logo.png crest (via a
// canvas data URL; skipped cleanly if it can't load), title, date stamp, tables and
// "Page X of Y" numbering, then downloads straight away with doc.save().
import {
  SDA_OFFERING_TYPES,
  baptismLabel,
  feeStatusInfo,
  formatRole,
  formatTZS,
  formatYear,
  offeringTypeInfo
} from '../data/constants';
import { computeLedger } from './registry';
import { formatGivingDate, summarizeOfferings } from './treasury';

const CHURCH = 'TIA SDA CHURCH  •  TUCASA TIA MBEYA';
const GREEN = [22, 101, 52];
const GREEN_SOFT = [232, 243, 236];
const INK = [17, 24, 39];
const MUTED = [75, 85, 99];
const LINE = [220, 229, 223];
const LOGO_SRC = '/logo.png';

let libs;
const loadLibs = () => {
  libs ??= Promise.all([import('jspdf'), import('jspdf-autotable')]).then(([jspdf, autotable]) => ({
    JsPDF: jspdf.jsPDF,
    autoTable: autotable.autoTable
  }));
  return libs;
};

let logoPromise;
/** /logo.png as a PNG data URL (cached), or null if it can't be loaded within 3 s. */
const loadLogo = () => {
  logoPromise ??= new Promise((resolve) => {
    if (typeof Image === 'undefined' || typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    const timer = setTimeout(() => resolve(null), 3000);
    img.onload = () => {
      clearTimeout(timer);
      try {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight);
        const w = img.naturalWidth * scale;
        const h = img.naturalHeight * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = LOGO_SRC;
  }).then((url) => {
    if (!url) logoPromise = undefined; // retry next time
    return url;
  });
  return logoPromise;
};

const stamp = (date = new Date()) =>
  date.toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const isoDay = (date = new Date()) => date.toISOString().slice(0, 10);

const safeName = (text = '') =>
  text
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 40) || 'Member';

// jsPDF's built-in fonts are WinAnsi: replace the few characters they can't draw.
const clean = (value) =>
  String(value ?? '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2022]/g, '');

/** Creates the document and draws the branded header. Returns { doc, autoTable, y }. */
async function startDocument({ title, subtitle, orientation = 'portrait', format = 'a4' }) {
  const [{ JsPDF, autoTable }, logo] = await Promise.all([loadLibs(), loadLogo()]);
  const doc = new JsPDF({ orientation, unit: 'mm', format });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;

  // Thin green band across the top.
  doc.setFillColor(...GREEN);
  doc.rect(0, 0, pageW, 3, 'F');

  let textX = margin;
  if (logo) {
    doc.addImage(logo, 'PNG', margin, 9, 18, 18);
    textX = margin + 23;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...GREEN);
  doc.text(CHURCH, textX, 14);

  doc.setFontSize(16);
  doc.setTextColor(...INK);
  doc.text(clean(title), textX, 21.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(clean(subtitle || `Generated ${stamp()}`), textX, 27);

  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.line(margin, 32, pageW - margin, 32);

  return { doc, autoTable, y: 38, margin, pageW };
}

/** Row of summary tiles (label over value). Returns the y below the tiles. */
function drawSummary(doc, { y, margin, pageW }, items) {
  const gap = 3;
  const width = (pageW - margin * 2 - gap * (items.length - 1)) / items.length;
  items.forEach((item, i) => {
    const x = margin + i * (width + gap);
    doc.setFillColor(...GREEN_SOFT);
    doc.setDrawColor(...LINE);
    doc.roundedRect(x, y, width, 15, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(clean(item.label).toUpperCase(), x + 3, y + 5.5);
    doc.setFont('courier', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...INK);
    doc.text(clean(item.value), x + 3, y + 11.5, { maxWidth: width - 6 });
  });
  return y + 21;
}

/** "Page X of Y" + a footer note on every page, then downloads the file. */
function finish(doc, filename, footerNote) {
  const pages = doc.getNumberOfPages();
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(...LINE);
    doc.line(14, pageH - 12, pageW - 14, pageH - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(clean(footerNote), 14, pageH - 7, { maxWidth: pageW - 60 });
    doc.text(`Page ${page} of ${pages}`, pageW - 14, pageH - 7, { align: 'right' });
  }
  doc.save(filename);
}

const tableTheme = (margin) => ({
  margin: { left: margin, right: margin, top: 14, bottom: 16 },
  styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2.2, textColor: INK, lineColor: LINE, lineWidth: 0.1 },
  headStyles: { fillColor: GREEN, textColor: [255, 255, 255], fontStyle: 'bold' },
  alternateRowStyles: { fillColor: [249, 251, 250] }
});

// ---------------------------------------------------------------- registry (leaders)
export async function exportRegistryPdf(members, scope = 'All members') {
  if (!members.length) return 0;
  const ledger = computeLedger(members);
  const ctx = await startDocument({
    title: 'Membership Registry',
    subtitle: `${scope}  •  Generated ${stamp()}`,
    orientation: 'landscape'
  });
  const { doc, autoTable, margin } = ctx;

  const y = drawSummary(doc, ctx, [
    { label: 'Members', value: ledger.total },
    { label: 'Fully paid', value: ledger.fullyPaid },
    { label: 'Semester 1 paid', value: ledger.semesterPaid },
    { label: 'Unpaid', value: ledger.unpaid },
    { label: 'Collected', value: formatTZS(ledger.revenue) }
  ]);

  autoTable(doc, {
    ...tableTheme(margin),
    startY: y,
    head: [['#', 'Full Name', 'Email', 'Phone', 'Access', 'Course', 'Year', 'Residence', 'Ministry', 'Baptism', 'Fee Status']],
    body: members.map((m, i) => [
      i + 1,
      clean(m.fullName || '—'),
      clean(m.email || ''),
      clean(m.phone || '—'),
      clean(m.leadershipPosition ? `${formatRole(m)} — ${m.leadershipPosition}` : formatRole(m)),
      clean(m.courseCode || m.courseName || '—'),
      clean(formatYear(m.academicDetails?.yearOfStudy)),
      clean([m.area, m.houseNumber].filter(Boolean).join(', ') || '—'),
      clean(m.ministryWing || 'None'),
      clean(baptismLabel(m.baptismStatus, { short: true })),
      clean(feeStatusInfo(m.feeStatus).label)
    ]),
    columnStyles: { 0: { cellWidth: 8 }, 1: { fontStyle: 'bold' }, 3: { font: 'courier' } }
  });

  finish(
    doc,
    `TIA-SDA-Member-Registry-${isoDay()}.pdf`,
    "Confidential — prepared for TUCASA TIA Mbeya leadership. Contains members' personal details."
  );
  return members.length;
}

// ---------------------------------------------------------------- treasury ledger (treasurer)
export async function exportTreasuryLedgerPdf(offerings, scope = 'All records') {
  if (!offerings.length) return 0;
  const summary = summarizeOfferings(offerings);
  const ctx = await startDocument({
    title: 'Treasury Ledger  •  Daftari la Hazina',
    subtitle: `${scope}  •  Generated ${stamp()}`,
    orientation: 'landscape'
  });
  const { doc, autoTable, margin } = ctx;

  let y = drawSummary(doc, ctx, [
    { label: 'Tithe (Zaka)', value: formatTZS(summary.tithe) },
    { label: 'Offerings (Sadaka)', value: formatTZS(summary.offerings) },
    { label: 'Grand total', value: formatTZS(summary.total) },
    { label: 'Receipts', value: summary.count }
  ]);

  const breakdown = SDA_OFFERING_TYPES.filter((t) => summary.byType[t.value]);
  if (breakdown.length) {
    autoTable(doc, {
      ...tableTheme(margin),
      startY: y,
      head: [['Category', 'Amount']],
      body: breakdown.map((t) => [clean(t.label), formatTZS(summary.byType[t.value])]),
      columnStyles: { 1: { halign: 'right', font: 'courier' } },
      tableWidth: 150
    });
    y = (doc.lastAutoTable?.finalY ?? y) + 6;
  }

  autoTable(doc, {
    ...tableTheme(margin),
    startY: y,
    head: [['Receipt No', 'Date', 'Member', 'Category', 'Method', 'Reference', 'Amount']],
    body: offerings.map((o) => [
      clean(o.receiptNo),
      clean(formatGivingDate(o.givingDate)),
      clean(o.memberName),
      clean(offeringTypeInfo(o.offeringType).short),
      clean(o.paymentMethod),
      clean(o.note || ''),
      formatTZS(o.amount)
    ]),
    foot: [['', '', '', '', '', 'Total', formatTZS(summary.total)]],
    footStyles: { fillColor: GREEN_SOFT, textColor: INK, fontStyle: 'bold' },
    columnStyles: { 0: { font: 'courier' }, 1: { font: 'courier' }, 6: { halign: 'right', font: 'courier' } }
  });

  finish(doc, `TIA-SDA-Treasury-Ledger-${isoDay()}.pdf`, 'TIA SDA Church treasury records • Confidential — for church leadership only.');
  return offerings.length;
}

// ---------------------------------------------------------------- giving statement (member)
export async function exportGivingStatementPdf(memberName, offerings) {
  const summary = summarizeOfferings(offerings);
  const first = offerings[offerings.length - 1]?.givingDate;
  const last = offerings[0]?.givingDate;
  const period = first ? `${formatGivingDate(first)} – ${formatGivingDate(last)}` : 'No records';
  const ctx = await startDocument({
    title: 'Personal Giving Statement',
    subtitle: `${memberName}  •  ${period}  •  Generated ${stamp()}`
  });
  const { doc, autoTable, margin } = ctx;

  const y = drawSummary(doc, ctx, [
    { label: 'Tithe returned', value: formatTZS(summary.tithe) },
    { label: 'Offerings given', value: formatTZS(summary.offerings) },
    { label: 'Total', value: formatTZS(summary.total) },
    { label: 'Receipts', value: summary.count }
  ]);

  autoTable(doc, {
    ...tableTheme(margin),
    startY: y,
    head: [['Receipt No', 'Date', 'Category', 'Method', 'Amount']],
    body: offerings.length
      ? offerings.map((o) => [
          clean(o.receiptNo),
          clean(formatGivingDate(o.givingDate)),
          clean(offeringTypeInfo(o.offeringType).short),
          clean(o.paymentMethod),
          formatTZS(o.amount)
        ])
      : [['—', '—', 'No offerings recorded yet', '—', '—']],
    foot: offerings.length ? [['', '', '', 'Total', formatTZS(summary.total)]] : undefined,
    footStyles: { fillColor: GREEN_SOFT, textColor: INK, fontStyle: 'bold' },
    columnStyles: { 0: { font: 'courier' }, 1: { font: 'courier' }, 4: { halign: 'right', font: 'courier' } }
  });

  finish(
    doc,
    `TIA-SDA-Giving-Statement-${safeName(memberName)}-${isoDay()}.pdf`,
    'Offerings recorded by the TIA SDA Church treasury. Contact the treasurer about any missing receipt.'
  );
  return offerings.length;
}

// ---------------------------------------------------------------- single receipt
export async function exportOfferingReceiptPdf(offering) {
  const type = offeringTypeInfo(offering.offeringType);
  const ctx = await startDocument({
    title: 'Official Offering Receipt',
    subtitle: `Risiti Rasmi ya Matoleo  •  Generated ${stamp()}`,
    format: 'a5'
  });
  const { doc, autoTable, margin, pageW } = ctx;
  let y = ctx.y;

  // Receipt number band
  doc.setFillColor(...GREEN_SOFT);
  doc.setDrawColor(...LINE);
  doc.roundedRect(margin, y, pageW - margin * 2, 13, 2, 2, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text('RECEIPT NO', margin + 4, y + 8);
  doc.setFont('courier', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...GREEN);
  doc.text(clean(offering.receiptNo), pageW - margin - 4, y + 8.5, { align: 'right' });
  y += 19;

  const rows = [
    ['Received from', offering.memberName],
    ['Giving date', formatGivingDate(offering.givingDate, { long: true })],
    ['Category', type.label],
    ['Payment method', offering.paymentMethod],
    ...(offering.note ? [['Reference', offering.note]] : []),
    ['Recorded by', offering.recordedByName || 'Church Treasury']
  ];

  autoTable(doc, {
    margin: { left: margin, right: margin },
    startY: y,
    theme: 'plain',
    body: rows.map(([label, value]) => [clean(label), clean(value)]),
    styles: { font: 'helvetica', fontSize: 9.5, cellPadding: 2.4, textColor: INK },
    columnStyles: { 0: { textColor: MUTED, cellWidth: 38 }, 1: { fontStyle: 'bold' } },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 1) {
        doc.setDrawColor(...LINE);
        doc.line(margin, data.cell.y + data.cell.height, pageW - margin, data.cell.y + data.cell.height);
      }
    }
  });
  y = (doc.lastAutoTable?.finalY ?? y) + 8;

  // Amount
  doc.setFillColor(...GREEN);
  doc.roundedRect(margin, y, pageW - margin * 2, 18, 2, 2, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text('AMOUNT  •  KIASI', margin + 4, y + 7);
  doc.setFont('courier', 'bold');
  doc.setFontSize(16);
  doc.text(formatTZS(offering.amount), pageW - margin - 4, y + 12, { align: 'right' });
  y += 28;

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text('"Bring all the tithes into the storehouse..." — Malachi 3:10', pageW / 2, y, { align: 'center' });

  finish(
    doc,
    `TIA-SDA-Receipt-${safeName(offering.receiptNo)}.pdf`,
    'TUCASA TIA Mbeya portal • Asante kwa uaminifu wako.'
  );
  return 1;
}
