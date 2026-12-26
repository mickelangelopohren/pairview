import type { FileDiffResponse } from '@pairview/shared';
import { memo, useMemo, type ReactElement } from 'react';
import Markdown, { type Components, type Options } from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import { findLineChanges } from '../code/changed-lines.js';
import { fenceFrontmatter } from './fence-frontmatter.js';
import { markChangedBlocks } from './mark-changed-blocks.js';
import { MarkdownCode } from './markdown-code.js';
import { MarkdownImage, MarkdownLink } from './markdown-link.js';

type RehypePlugins = NonNullable<Options['rehypePlugins']>;
type HtmlTree = Parameters<typeof markChangedBlocks>[0];

const REMARK_PLUGINS = [remarkGfm];
// Other elements that are not allowed leave their text behind. The text of these is not meant to
// be read.
const SAFE_HTML = Object.freeze({ ...defaultSchema, strip: ['script', 'style', 'title'] });
const COMPONENTS: Components = Object.freeze({
  a: MarkdownLink,
  code: MarkdownCode,
  img: MarkdownImage,
});

export interface MarkdownPreviewProps {
  readonly diff: FileDiffResponse;
}

// The new version of a Markdown file, as it reads. Loaded only when a preview opens: see
// LazyMarkdownPreview.
export const MarkdownPreview = memo(function MarkdownPreview({
  diff,
}: MarkdownPreviewProps): ReactElement {
  const text = useMemo(() => fenceFrontmatter(diff.newLines).join('\n'), [diff]);
  const rehypePlugins = useMemo(() => createRehypePlugins(diff), [diff]);

  return (
    <div className="markdown">
      <Markdown
        remarkPlugins={REMARK_PLUGINS}
        rehypePlugins={rehypePlugins}
        components={COMPONENTS}
      >
        {text}
      </Markdown>
    </div>
  );
});

// The file may come from anyone, so its HTML is made safe before anything is added to it.
function createRehypePlugins({ status, hunks, newLines }: FileDiffResponse): RehypePlugins {
  const makeSafe: RehypePlugins = [rehypeRaw, [rehypeSanitize, SAFE_HTML]];

  // In a new file every block would be marked, which says nothing.
  if (status !== 'modified') return makeSafe;

  const changedText = { lines: newLines, changes: findLineChanges(hunks) };
  const markChanges = () => (tree: HtmlTree) => {
    markChangedBlocks(tree, changedText);
  };

  return [...makeSafe, markChanges];
}
