import type { FileDiffResponse } from '@pairview/shared';
import { useState, type ReactElement, type SyntheticEvent } from 'react';
import { Loading } from '../common/loading.js';
import type { FileSource } from '../file/file-source.js';
import { useImageAddresses } from './use-image-addresses.js';

interface ImagePreviewProps {
  readonly diff: FileDiffResponse;
  readonly source: FileSource;
  // False to show only the file as it is now.
  readonly showsOld: boolean;
}

interface PictureProps {
  readonly label: string;
  readonly address: string;
}

type PictureState = 'loading' | 'shown' | 'failed';

const STATUS_LABELS = Object.freeze({
  added: 'New',
  modified: 'Replaced',
  deleted: 'Deleted',
  unchanged: 'Unchanged',
});

export function ImagePreview({ diff, source, showsOld }: ImagePreviewProps): ReactElement {
  const { addresses, error } = useImageAddresses(diff, source);

  if (error !== null) return <p className="file-message error">{error}</p>;

  if (addresses === null) return <Loading label="Loading the image…" />;

  const { oldAddress, newAddress } = addresses;
  const status = STATUS_LABELS[diff.status];
  const isDeleted = diff.status === 'deleted';
  const hasBoth = diff.status === 'modified' && showsOld && oldAddress !== null;
  const address = isDeleted ? oldAddress : newAddress;

  return (
    <div className="images">
      {hasBoth && <Picture key={oldAddress} label="Before" address={oldAddress} />}
      {address === null ? (
        <p className="file-message">
          {status}. This image cannot be shown: it changed again, or is larger than 20 MB.
        </p>
      ) : (
        <Picture key={address} label={status} address={address} />
      )}
    </div>
  );
}

function Picture({ label, address }: PictureProps): ReactElement {
  const [state, setState] = useState<PictureState>('loading');
  const [size, setSize] = useState('');

  function show({ currentTarget }: SyntheticEvent<HTMLImageElement>): void {
    const { naturalWidth, naturalHeight } = currentTarget;

    setSize(`${String(naturalWidth)} × ${String(naturalHeight)}`);
    setState('shown');
  }

  function fail(): void {
    setState('failed');
  }

  return (
    <figure>
      <figcaption>
        {label} <small>{size}</small>
      </figcaption>
      {state === 'loading' && <Loading label="Loading the image…" />}
      {state === 'failed' ? (
        <p className="file-message">This is not an image that the browser can show.</p>
      ) : (
        <img src={address} alt={label} hidden={state === 'loading'} onLoad={show} onError={fail} />
      )}
    </figure>
  );
}
