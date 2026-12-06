import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Generic branded print/PDF runner (receipts, statements, ledgers).
 * printDocument(render) mounts `render(onLogoSettled, generatedAtMs)` into <body>, waits for the logo
 * to load (or fail, max 1.5 s) so it appears on paper, then opens the print dialog —
 * "Save as PDF" produces the file. The document is removed again after printing.
 *
 * Usage: const { printDocument, printPortal, preparing } = usePrintDocument();
 *        printDocument((onLogo, at) => <OfferingReceipt offering={o} generatedAt={at} onLogoSettled={onLogo} />);
 *        …   {printPortal}
 */
export default function usePrintDocument() {
  const [job, setJob] = useState(null); // { render, ready }

  const printDocument = useCallback((render) => {
    setJob({ render, generatedAt: Date.now(), ready: false });
  }, []);

  const markReady = useCallback(() => {
    setJob((current) => (current && !current.ready ? { ...current, ready: true } : current));
  }, []);

  useEffect(() => {
    if (!job || job.ready) return undefined;
    const timer = setTimeout(markReady, 1500);
    return () => clearTimeout(timer);
  }, [job, markReady]);

  useEffect(() => {
    if (!job?.ready) return undefined;
    const finish = () => setJob(null);
    window.addEventListener('afterprint', finish);
    const frame = requestAnimationFrame(() => window.print());
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('afterprint', finish);
    };
  }, [job?.ready]);

  const printPortal = job ? createPortal(job.render(markReady, job.generatedAt), document.body) : null;

  return { printDocument, printPortal, preparing: Boolean(job) };
}
