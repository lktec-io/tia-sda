import { useCallback } from 'react';
import usePdfDownload from './usePdfDownload';

/**
 * "Export Registry to PDF": builds the branded registry report with jsPDF and
 * downloads the .pdf file directly (no print dialog). The generator is loaded on demand.
 *
 * Usage: const { exportPdf, preparing, error } = useRegistryPrint();
 *        exportPdf(members, 'All members');
 * (printPortal is kept as null for compatibility with older call sites.)
 */
export default function useRegistryPrint() {
  const { download, preparing, error } = usePdfDownload();

  const exportPdf = useCallback(
    (members, scope = 'All members') => {
      if (!members.length) return Promise.resolve(0);
      return download(async () => {
        const { exportRegistryPdf } = await import('../lib/pdf');
        return exportRegistryPdf(members, scope);
      });
    },
    [download]
  );

  return { exportPdf, printPortal: null, preparing, error };
}
