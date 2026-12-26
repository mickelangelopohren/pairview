import { useEffect, useState, type ComponentProps, type ReactElement } from 'react';
import type { ExtraProps } from 'react-markdown';
import { colorCode, type ColoredCode } from '../highlight/highlighter.js';
import { findLanguage } from '../highlight/languages.js';

const LANGUAGE_CLASS = /\blanguage-(\S+)/;

// Only a code block that names its language gets colors, as on GitHub.
export function MarkdownCode({
  className = '',
  children,
}: ComponentProps<'code'> & ExtraProps): ReactElement {
  const languageName = LANGUAGE_CLASS.exec(className)?.[1];

  if (languageName === undefined || typeof children !== 'string') return <code>{children}</code>;

  return <CodeBlock code={children} language={findLanguage(languageName)} />;
}

interface CodeBlockProps {
  readonly code: string;
  readonly language: string;
}

// The code can be read at once, and gets its colors when they are ready.
function CodeBlock({ code, language }: CodeBlockProps): ReactElement {
  const [colored, setColored] = useState<ColoredCode | null>(null);
  const isReady = colored?.code === code && colored.language === language;

  useEffect(() => {
    let isCurrent = true;

    colorCode(code, language).then(
      (newColored) => {
        if (isCurrent) setColored(newColored);
      },
      // Code without colors is still good to read.
      (error: unknown) => {
        console.error(error);
      },
    );

    return () => {
      isCurrent = false;
    };
  }, [code, language]);

  if (!isReady) return <code>{code}</code>;

  return (
    <code>
      {colored.parts.map(({ text, style }, index) => (
        <span key={index} style={style}>
          {text}
        </span>
      ))}
    </code>
  );
}
