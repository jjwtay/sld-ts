import { createText } from "@xmlez/adapter";

import type { Expression } from "./parts.js";

const TOKEN =
  /\s*(?:(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+)|'((?:[^']|'')*)'|"([^"]+)"|([\p{L}_][\p{L}\p{N}_:.]*)|([-+*/(),]))/uy;

interface Token {
  readonly kind: "literal" | "name" | "quoted" | "sign";
  readonly text: string;
}

function tokensOf(source: string): readonly Token[] | undefined {
  const text = source.trimEnd();
  const tokens: Token[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.length) {
    const match = TOKEN.exec(text);
    if (match === null) {
      return undefined;
    }
    const [, number, quote, quoted, name, sign] = match;
    if (number !== undefined || quote !== undefined) {
      tokens.push({ kind: "literal", text: number ?? quote?.replaceAll("''", "'") ?? "" });
    } else if (quoted !== undefined) {
      tokens.push({ kind: "quoted", text: quoted });
    } else {
      tokens.push({ kind: name === undefined ? "sign" : "name", text: name ?? sign ?? "" });
    }
  }
  return tokens;
}

const literal = (text: string): Expression => ({ kind: "Literal", content: [createText(text)] });

const OPERATORS = [
  { "+": "Add", "-": "Sub" },
  { "*": "Mul", "/": "Div" },
] as const satisfies readonly Readonly<Record<string, Expression["kind"]>>[];

/** Reads the expression of `tokens`, from the first on. */
class Reader {
  private at = 0;
  constructor(private readonly tokens: readonly Token[]) {}

  /** All of the tokens as one expression, or `undefined` when they are none. */
  all(): Expression | undefined {
    const expression = this.sum(0);
    return this.at === this.tokens.length ? expression : undefined;
  }

  private takes(sign: string): boolean {
    const { kind, text } = this.tokens[this.at] ?? {};
    const isNext = kind === "sign" && text === sign;
    this.at += isNext ? 1 : 0;
    return isNext;
  }

  /** Terms with the operators of `level`, and of those that bind more. */
  private sum(level: number): Expression | undefined {
    const operators = Object.entries(OPERATORS[level] ?? {});
    if (operators.length === 0) {
      return this.term();
    }
    let left = this.sum(level + 1);
    for (;;) {
      const [, kind] = operators.find(([sign]) => this.takes(sign)) ?? [];
      if (left === undefined || kind === undefined) {
        return left;
      }
      const right = this.sum(level + 1);
      left = right === undefined ? undefined : { kind, expression: [left, right] };
    }
  }

  private term(): Expression | undefined {
    if (this.takes("-")) {
      const negated = this.term();
      return negated === undefined
        ? undefined
        : { kind: "Sub", expression: [literal("0"), negated] };
    }
    if (this.takes("(")) {
      const inner = this.sum(0);
      return this.takes(")") ? inner : undefined;
    }
    const token = this.tokens[this.at];
    if (token === undefined || token.kind === "sign") {
      return undefined;
    }
    this.at += 1;
    if (token.kind === "literal") {
      return literal(token.text);
    }
    return token.kind === "name" && this.takes("(")
      ? this.call(token.text)
      : { kind: "PropertyName", value: token.text };
  }

  /** The function `name`, whose `(` was read. */
  private call(name: string): Expression | undefined {
    const expression: Expression[] = [];
    if (this.takes(")")) {
      return { kind: "Function", name };
    }
    do {
      const argument = this.sum(0);
      if (argument === undefined) {
        return undefined;
      }
      expression.push(argument);
    } while (this.takes(","));
    return this.takes(")") ? { kind: "Function", name, expression } : undefined;
  }
}

/** The expression that `source` is in the language CQL of GeoServer, or `undefined` for anything else. */
export function parsedCql(source: string): Expression | undefined {
  const tokens = tokensOf(source);
  return tokens === undefined ? undefined : new Reader(tokens).all();
}
