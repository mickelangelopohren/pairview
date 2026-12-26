import type { FileDiffResponse } from '@pairview/shared';
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { Loading } from '../common/loading.js';
import type { FileSource } from '../file/file-source.js';
import { isDamagedPdf, isPdf } from './pdf-content.js';
import { STATUS_LABELS } from './status-labels.js';
import { useFileBytes } from './use-file-bytes.js';

// Chromium's viewer gives them over a third of the frame. The other viewers ignore this.
const HIDE_THUMBNAILS = '#navpanes=0';

interface PdfPreviewProps {
  readonly diff: FileDiffResponse;
  readonly source: FileSource;
}

interface PdfFileProps {
  readonly path: string;
  readonly status: string;
  readonly bytes: string;
}

interface DownloadLinkProps {
  readonly path: string;
  readonly address: string;
}

// The file as it is now, or as it was before it was deleted, in the browser's own viewer.
export function PdfPreview({ diff, source }: PdfPreviewProps): ReactElement {
  const { bytes, error } = useFileBytes({ diff, source, enabled: true });
  const status = STATUS_LABELS[diff.status];

  if (error !== null) return <p className="file-message error">{error}</p>;

  if (bytes === null) return <Loading label="Loading the PDF…" />;

  const shownBytes = diff.status === 'deleted' ? bytes.oldBytes : bytes.newBytes;

  if (shownBytes === null) {
    return (
      <p className="file-message">
        {status}. This PDF cannot be shown: it changed again, or is larger than 20 MB.
      </p>
    );
  }

  return <PdfFile path={diff.path} status={status} bytes={shownBytes} />;
}

function PdfFile({ path, status, bytes }: PdfFileProps): ReactElement | null {
  const content = useMemo(() => atob(bytes), [bytes]);
  const isDamaged = useMemo(() => isDamagedPdf(content), [content]);
  const address = usePdfAddress(content);

  if (!isPdf(content)) {
    return <p className="file-message">{status}. This is not a PDF that the browser can show.</p>;
  }

  if (address === null) return null;

  if (isDamaged) {
    return (
      <p className="file-message">
        {status}. This PDF is damaged, so it cannot be shown.{' '}
        <DownloadLink path={path} address={address} />
      </p>
    );
  }

  // Without a viewer, the frame would start a download by itself.
  if (!navigator.pdfViewerEnabled) {
    return (
      <p className="file-message">
        {status}. This browser does not show PDF files.{' '}
        <DownloadLink path={path} address={address} />
      </p>
    );
  }

  return (
    <figure className="pdf">
      <figcaption>{status}</figcaption>
      <iframe src={`${address}${HIDE_THUMBNAILS}`} title={path} />
    </figure>
  );
}

function DownloadLink({ path, address }: DownloadLinkProps): ReactElement {
  return (
    <a href={address} download={path.split('/').at(-1)}>
      Download it
    </a>
  );
}

function usePdfAddress(content: string): string | null {
  const [address, setAddress] = useState<string | null>(null);

  useEffect(() => {
    const bytes = Uint8Array.from(content, (character) => character.charCodeAt(0));
    // The type makes the browser open the file as a PDF, whatever is really in it.
    const newAddress = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    setAddress(newAddress);

    return () => {
      URL.revokeObjectURL(newAddress);
    };
  }, [content]);

  return address;
}
