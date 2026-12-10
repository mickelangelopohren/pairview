const WORD = /^[\p{L}\p{N}_$]+$/u;
const WORD_CHARACTER = /[\p{L}\p{N}_$]/u;

// A double click on a word can also take the space after it.
export function readWord(selectedText: string): string | null {
  const text = selectedText.trim();

  return WORD.test(text) ? text : null;
}

export function findWordStarts(text: string, word: string): readonly number[] {
  const starts: number[] = [];
  let start = text.indexOf(word);

  while (start !== -1) {
    const end = start + word.length;

    if (!isWordCharacter(text[start - 1]) && !isWordCharacter(text[end])) starts.push(start);

    start = text.indexOf(word, end);
  }

  return starts;
}

function isWordCharacter(character: string | undefined): boolean {
  return character !== undefined && WORD_CHARACTER.test(character);
}
