import { randomInt } from 'node:crypto'

const UPPERCASE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const LOWERCASE_CHARS = 'abcdefghijklmnopqrstuvwxyz'
const DIGIT_CHARS = '0123456789'
const SPECIAL_CHARS = '!@#$%*?_-+='
const ALL_PASSWORD_CHARS = `${UPPERCASE_CHARS}${LOWERCASE_CHARS}${DIGIT_CHARS}${SPECIAL_CHARS}`
const PASSWORD_LENGTH = 8

function pickRandomChar(charset: string): string {
  return charset[randomInt(0, charset.length)]
}

/**
 * Generates a cryptographically random 8-character password guaranteed to mix
 * uppercase letters, lowercase letters, digits, and special characters.
 */
export function generateFlagshipPassword(): string {
  const chars = [
    pickRandomChar(UPPERCASE_CHARS),
    pickRandomChar(LOWERCASE_CHARS),
    pickRandomChar(DIGIT_CHARS),
    pickRandomChar(SPECIAL_CHARS),
  ]

  while (chars.length < PASSWORD_LENGTH) {
    chars.push(pickRandomChar(ALL_PASSWORD_CHARS))
  }

  for (let index = chars.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(0, index + 1)
    ;[chars[index], chars[swapIndex]] = [chars[swapIndex], chars[index]]
  }

  return chars.join('')
}
