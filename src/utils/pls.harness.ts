// Test-only: the Edexcel GCSE Programming Language Subset, as patterns a line
// of code must not match. Shared by the tests of the shipped GCSE books
// (parsonsGcseBooks.test.ts, gcseExamPracticeBook.test.ts).

// Constructs outside the PLS. Each pattern is checked against code with its
// comment and string literals blanked out, so a prompt mentioning "in" is fine.
export const NOT_IN_PLS: Array<[RegExp, string]> = [
  [/\bf"|\bf'/, 'f-string'],
  [/\b(break|continue|lambda|try|except|with|global|pass)\b/, 'keyword outside the PLS'],
  [/\bwhile\s+True\b/, 'while True'],
  [/\b(?:[-+*/%]|\/\/|\*\*)=/, 'compound assignment'],
  [/\bif\b[^:]*\bin\b|\bwhile\b[^:]*\bin\b|\bnot in\b/, '"in" used as a test'],
  [/\[\s*-\s*\d/, 'negative index'],
  [/\b(max|min|sum|sorted|abs|enumerate|zip|map|filter|any|all|type|isinstance)\(/, 'built-in outside the PLS'],
  [/\.(pop|remove|sort|reverse|join|count|startswith|endswith|title|capitalize|isnumeric|append_|extend)\(/, 'method outside the PLS'],
  [/\bfor\s+_\b/, 'identifier must start with a letter'],
]

export const blankStrings = (line: string) => line.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""')

export function printTakesOneItem(line: string): boolean {
  const at = line.indexOf('print(')
  if (at === -1) return true
  let depth = 0
  for (const ch of line.slice(at + 6)) {
    if (ch === '(' || ch === '[') depth++
    else if (ch === ')' || ch === ']') { if (depth === 0) return true; depth-- }
    else if (ch === ',' && depth === 0) return false
  }
  return true
}

/** Every way a program steps outside the PLS, one message per offending line. */
export function plsProblems(source: string): string[] {
  const problems: string[] = []
  for (const line of source.split('\n')) {
    const code = blankStrings(line.replace(/\s*#.*$/, ''))
    for (const [pattern, why] of NOT_IN_PLS) if (pattern.test(code)) problems.push(`${why}: ${line.trim()}`)
    if (!printTakesOneItem(code)) problems.push(`print() with more than one item: ${line.trim()}`)
  }
  return problems
}
