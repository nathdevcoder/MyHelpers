import type { Pick } from './dom.js'

/** Thrown when an instruction string cannot be understood. The message says what was expected. */
export class InstructionError extends Error {
  constructor(instruction: string, expected: string) {
    super(`Invalid instruction "${instruction}". Expected ${expected}.`)
    this.name = 'InstructionError'
  }
}

/**
 * Splits an instruction into `count` fields. The last field takes the rest of the string,
 * so selectors may contain colons (`a:not(.x)`, `li:first-child`).
 */
export function splitInstruction(instruction: string, count: number): string[] {
  const parts: string[] = []
  let rest = instruction
  for (let i = 0; i < count - 1; i++) {
    const at = rest.indexOf(':')
    if (at === -1) {
      parts.push(rest)
      rest = ''
      continue
    }
    parts.push(rest.slice(0, at))
    rest = rest.slice(at + 1)
  }
  parts.push(rest)
  return parts.map((part) => part.trim())
}

/** v1 spelled "first" as "one"; both are accepted. */
export function parsePick(value: string, instruction: string, expected: string): Pick {
  if (value === 'all' || value === 'first' || value === 'last') return value
  if (value === 'one') return 'first'
  throw new InstructionError(instruction, expected)
}
