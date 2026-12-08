import { useCallback, useState } from 'react';

/**
 * Runs a PDF generator from src/lib/pdf.js (which saves the file directly — no print
 * dialog) and tracks its state for the button that started it.
 *
 * Usage: const { download, preparing, error } = usePdfDownload();
 *        download(() => exportOfferingReceiptPdf(offering));
 */
export default function usePdfDownload() {
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState('');

  const download = useCallback(async (generate) => {
    setPreparing(true);
    setError('');
    try {
      return await generate();
    } catch (err) {
      console.error('PDF export failed:', err);
      setError('The PDF could not be created. Please check your connection and try again.');
      return 0;
    } finally {
      setPreparing(false);
    }
  }, []);

  return { download, preparing, error };
}
