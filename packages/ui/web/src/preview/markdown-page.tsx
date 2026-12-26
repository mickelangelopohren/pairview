import type { FileDiffResponse } from '@pairview/shared';
import { memo, useMemo, type ReactElement } from 'react';
import Markdown, { type Components, type Options } from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import { findLineChanges } from '../code/changed-lines.js';
import { BLOCK_ELEMENTS } from './block-elements.js';
import { fenceFrontmatter } from './fence-frontmatter.js';
import { markBlocks, type HtmlParent } from './mark-blocks.js';
import { MarkdownImage, MarkdownLink } from './markdown-link.js';

type RehypePlugins = NonNullable<Options['rehypePlugins']>;

const REMARK_PLUGINS = [remarkGfm];
// Other elements that are not allowed leave their text behind. The text of these is not meant to
// be read.
const SAFE_HTML = Object.freeze({ ...defaultSchema, strip: ['script', 'style', 'title'] });
const COMPONENTS: Components = Object.freeze({
  a: MarkdownLink,
  img: MarkdownImage,
  ...BLOCK_ELEMENTS,
});

interface MarkdownPageProps {
  readonly diff: FileDiffResponse;
}

// Reading the Markdown is slow for large files, so a new comment must not do it again.
export const MarkdownPage = memo(function MarkdownPage({ diff }: MarkdownPageProps): ReactElement {
  const text = useMemo(() => fenceFrontmatter(diff.newLines).join('\n'), [diff]);
  const rehypePlugins = useMemo(() => createRehypePlugins(diff), [diff]);

  return (
    <Markdown remarkPlugins={REMARK_PLUGINS} rehypePlugins={rehypePlugins} components={COMPONENTS}>
      {text}
    </Markdown>
  );
});

// The file may come from anyone, so its HTML is made safe before anything is added to it.
function createRehypePlugins({ status, hunks, newLines }: FileDiffResponse): RehypePlugins {
  // In a new file every block would be marked, which says nothing.
  const changes = findLineChanges(status === 'modified' ? hunks : []);
  const mark = () => (page: HtmlParent) => {
    markBlocks(page, { lines: newLines, changes });
  };

  return [rehypeRaw, [rehypeSanitize, SAFE_HTML], mark];
}
