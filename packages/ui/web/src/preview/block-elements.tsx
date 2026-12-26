import type { ReactElement } from 'react';
import type { ExtraProps } from 'react-markdown';
import { AddCommentButton, BlockComments, useHasComments } from './block-comments.js';
import { CodeBlock } from './code-block.js';
import {
  ADD_COMMENT,
  BLOCK_COMMENTS,
  CODE_BLOCK,
  MERMAID_DIAGRAM,
  ROW_COMMENTS,
  type BlockProperties,
  type CodeBlockProperties,
} from './mark-blocks.js';
import { MermaidDiagram } from './mermaid-diagram.js';

// What React shows for the elements that markBlocks adds to the page.
export const BLOCK_ELEMENTS = Object.freeze({
  [ADD_COMMENT]: AddCommentElement,
  [BLOCK_COMMENTS]: BlockCommentsElement,
  [ROW_COMMENTS]: RowCommentsElement,
  [CODE_BLOCK]: CodeBlockElement,
  [MERMAID_DIAGRAM]: MermaidDiagramElement,
});

function AddCommentElement({ node }: ExtraProps): ReactElement {
  const { firstLine, lastLine } = readBlock(node);

  return <AddCommentButton firstLine={firstLine} lastLine={lastLine} />;
}

function BlockCommentsElement({ node }: ExtraProps): ReactElement {
  return <BlockComments block={readBlock(node)} />;
}

function RowCommentsElement({ node }: ExtraProps): ReactElement | null {
  const block = readBlock(node);
  const hasComments = useHasComments(block);

  if (!hasComments) return null;

  return (
    <tr className="row-comments">
      <td colSpan={Number(node?.properties.columns)}>
        <BlockComments block={block} />
      </td>
    </tr>
  );
}

function CodeBlockElement({ node }: ExtraProps): ReactElement {
  return <CodeBlock block={readCodeBlock(node)} />;
}

function MermaidDiagramElement({ node }: ExtraProps): ReactElement {
  return <MermaidDiagram code={String(node?.properties.code)} />;
}

function readBlock(node: ExtraProps['node']): BlockProperties {
  const { firstLine, lastLine, ownsFrom, ownsTo } = node?.properties ?? {};

  return {
    firstLine: Number(firstLine),
    lastLine: Number(lastLine),
    ownsFrom: Number(ownsFrom),
    ownsTo: Number(ownsTo),
  };
}

function readCodeBlock(node: ExtraProps['node']): CodeBlockProperties {
  const { code, languageClass, firstCodeLine, lineChanges } = node?.properties ?? {};

  return {
    ...readBlock(node),
    code: String(code),
    languageClass: String(languageClass),
    firstCodeLine: Number(firstCodeLine),
    lineChanges: Array.isArray(lineChanges) ? lineChanges.map(String) : [],
  };
}
