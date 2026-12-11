export interface ParsedShellCommand {
  raw: string;
  tokens: string[];
  redirect?: {
    mode: 'overwrite' | 'append';
    file: string;
    tokensBeforeRedirect: string[];
  };
}

export function tokenizeCommand(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  let escaped = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (escaped) {
      if (ch === 'n') current += '\n';
      else if (ch === 't') current += '\t';
      else current += ch;
      escaped = false;
      continue;
    }

    if (ch === '\\' && quote !== "'") {
      escaped = true;
      continue;
    }

    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }

    if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      continue;
    }

    // Handle > and >> if adjacent
    if (ch === '>') {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      if (input[i + 1] === '>') {
        tokens.push('>>');
        i += 1;
      } else {
        tokens.push('>');
      }
      continue;
    }

    current += ch;
  }

  if (quote !== null) {
    throw new Error(`Syntax error: unterminated ${quote} quote`);
  }

  if (current.length > 0) {
    tokens.push(current);
  }

  return tokens;
}

export function parseShellCommand(raw: string): ParsedShellCommand {
  const tokens = tokenizeCommand(raw.trim());
  const redirIdx = tokens.findIndex((t) => t === '>' || t === '>>');
  if (redirIdx !== -1 && redirIdx < tokens.length - 1) {
    return {
      raw,
      tokens,
      redirect: {
        mode: tokens[redirIdx] === '>>' ? 'append' : 'overwrite',
        file: tokens[redirIdx + 1],
        tokensBeforeRedirect: tokens.slice(0, redirIdx),
      },
    };
  }
  return { raw, tokens };
}
