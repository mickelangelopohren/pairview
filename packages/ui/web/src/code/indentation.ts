const TAB_WIDTH = 4;
const DEFAULT_STEP = 2;
const COMMENT_LINE = /^\s*\*/;

// Null when the line is blank.
export function measureIndent(line: string): number | null {
  const firstCharacter = line.search(/\S/);

  if (firstCharacter === -1) return null;

  const spaces = line.slice(0, firstCharacter).replaceAll('\t', ' '.repeat(TAB_WIDTH));

  return spaces.length;
}

// How many columns the file uses for each level of indentation.
export function findIndentStep(lines: readonly string[]): number {
  let step = Infinity;

  for (const line of lines) {
    const indent = measureIndent(line) ?? 0;

    if (indent > 1 && !COMMENT_LINE.test(line)) step = Math.min(step, indent);
  }

  return step === Infinity ? DEFAULT_STEP : Math.min(step, TAB_WIDTH);
}

// Blank lines get the indentation around them, so that the guides are not interrupted.
export function fillBlankIndents(indents: readonly (number | null)[]): readonly number[] {
  const indentsBelow = carryForward(indents.toReversed()).toReversed();
  const indentsAbove = carryForward(indents);

  return indents.map((indent, index) => {
    return indent ?? Math.min(indentsAbove[index] ?? 0, indentsBelow[index] ?? 0);
  });
}

function carryForward(indents: readonly (number | null)[]): readonly number[] {
  let last = 0;

  return indents.map((indent) => {
    last = indent ?? last;

    return last;
  });
}
