import { createContext, useContext, type ComponentProps, type ReactElement } from 'react';
import type { ExtraProps } from 'react-markdown';

const WEB_ADDRESS = /^https?:\/\//i;

const InsideLinkContext = createContext(false);

// Web addresses open in another tab. Any other address would replace Pairview with a page that
// does not exist, so it is only shown.
export function MarkdownLink({
  href = '',
  title,
  children,
}: ComponentProps<'a'> & ExtraProps): ReactElement {
  const content = <InsideLinkContext value={true}>{children}</InsideLinkContext>;

  if (!WEB_ADDRESS.test(href)) {
    return (
      <span className="local-link" title={href}>
        {content}
      </span>
    );
  }

  return (
    <a href={href} title={title ?? href} target="_blank" rel="noreferrer">
      {content}
    </a>
  );
}

// Loading an image from the web would tell its server that the file was opened, and the server
// does not send the project's own images. So an image shows as its description.
export function MarkdownImage({
  src = '',
  alt = '',
}: ComponentProps<'img'> & ExtraProps): ReactElement {
  const isInsideLink = useContext(InsideLinkContext);
  const address = typeof src === 'string' ? src : '';
  const description = (
    <span className="image-description">Image: {alt === '' ? address : alt}</span>
  );

  // A link cannot hold another link.
  if (isInsideLink) return description;

  return <MarkdownLink href={address}>{description}</MarkdownLink>;
}
