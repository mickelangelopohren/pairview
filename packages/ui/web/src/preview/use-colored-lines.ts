import { useEffect, useMemo, useState } from 'react';
import { colorCode, type CodePart, type ColoredCode } from '../highlight/highlighter.js';
import { PLAIN_TEXT } from '../highlight/languages.js';

type CodeLines = readonly (readonly CodePart[])[];

const NO_STYLE = Object.freeze({});

// The code can be read at once, and gets its colors when they are ready.
export function useColoredLines(code: string, language: string): CodeLines {
  const [colored, setColored] = useState<ColoredCode | null>(null);
  const plainLines = useMemo(() => splitPlainLines(code), [code]);
  const isReady = colored?.code === code && colored.language === language;

  useEffect(() => {
    if (language === PLAIN_TEXT) return undefined;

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

  return isReady ? colored.lines : plainLines;
}

function splitPlainLines(code: string): CodeLines {
  return code.split('\n').map((text) => [{ text, style: NO_STYLE }]);
}
