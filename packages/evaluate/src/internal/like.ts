/** The signs of a pattern. */
export interface PatternSigns {
  /** Stands for any text, also none. */
  readonly any?: string | undefined;
  /** Stands for one character. */
  readonly one?: string | undefined;
  /** Comes before a sign that is meant as itself. */
  readonly escape?: string | undefined;
}

const ANY = Symbol("any");
const ONE = Symbol("one");
type Token = string | typeof ANY | typeof ONE;

function tokensOf(pattern: string, { any, one, escape }: PatternSigns): readonly Token[] {
  const tokens: Token[] = [];
  let isEscaped = false;
  for (const sign of pattern) {
    if (isEscaped) {
      tokens.push(sign);
      isEscaped = false;
    } else if (sign === escape) {
      isEscaped = true;
    } else {
      tokens.push(sign === any ? ANY : sign === one ? ONE : sign);
    }
  }
  return tokens;
}

/** Whether all of `text` fits `pattern`. It takes no longer than the product of their lengths. */
export function isLike(text: string, pattern: string, signs: PatternSigns): boolean {
  const [characters, tokens] = [[...text], tokensOf(pattern, signs)];
  let [at, token] = [0, 0];
  /** The last `ANY`, and where the text after it starts. */
  let [anyToken, anyAt] = [-1, 0];
  while (at < characters.length) {
    if (tokens[token] === ANY) {
      [anyToken, anyAt] = [token, at];
      token += 1;
    } else if (token < tokens.length && [ONE, characters[at]].includes(tokens[token])) {
      at += 1;
      token += 1;
    } else if (anyToken >= 0) {
      anyAt += 1;
      [at, token] = [anyAt, anyToken + 1];
    } else {
      return false;
    }
  }
  return tokens.slice(token).every((rest) => rest === ANY);
}
