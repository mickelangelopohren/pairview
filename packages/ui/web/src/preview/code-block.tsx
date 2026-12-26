import { Fragment, type ReactElement } from 'react';
import { findLanguage } from '../highlight/languages.js';
import { AddCommentButton, BlockComments } from './block-comments.js';
import type { CodeBlockProperties } from './mark-blocks.js';
import { useColoredLines } from './use-colored-lines.js';

const LANGUAGE_CLASS = /\blanguage-(\S+)/;

interface CodeBlockProps {
  readonly block: CodeBlockProperties;
}

// Each line can be chosen and commented on by itself, as in Diff and File.
export function CodeBlock({ block }: CodeBlockProps): ReactElement {
  const { code, languageClass, firstCodeLine, lineChanges, ownsFrom, ownsTo } = block;
  // Only a code block that names its language gets colors, as on GitHub.
  const languageName = LANGUAGE_CLASS.exec(languageClass)?.[1] ?? '';
  const lines = useColoredLines(code, findLanguage(languageName));

  return (
    <pre>
      <code>
        {lines.map((parts, index) => {
          const line = firstCodeLine + index;
          const change = lineChanges[index] ?? '';
          const isFirst = index === 0;
          const isLast = index === lines.length - 1;
          const lineBlock = {
            firstLine: line,
            lastLine: line,
            ownsFrom: isFirst ? ownsFrom : line,
            ownsTo: isLast ? ownsTo : line,
          };

          return (
            <Fragment key={line}>
              <div className="block code-line" {...(change !== '' && { 'data-change': change })}>
                {parts.map(({ text, style }, partIndex) => (
                  <span key={partIndex} style={style}>
                    {text}
                  </span>
                ))}
                <AddCommentButton firstLine={line} lastLine={line} isTabStop={isFirst} />
              </div>
              <BlockComments block={lineBlock} />
            </Fragment>
          );
        })}
      </code>
    </pre>
  );
}
