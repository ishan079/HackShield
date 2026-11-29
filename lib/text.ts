/**
 * Typography & formatting utilities.
 */

/**
 * Truncates filenames or long identifiers in the middle so file extensions
 * and trailing identifiers remain visible.
 */
export function middleTruncate(input: string, maxLength = 28): string {
  if (!input || input.length <= maxLength) return input
  const dotIndex = input.lastIndexOf('.')
  const hasExtension = dotIndex > 0 && input.length - dotIndex <= 8
  const tailLength = hasExtension
    ? Math.max(7, input.length - dotIndex + 3)
    : Math.max(6, Math.floor((maxLength - 1) * 0.38))
  const headLength = Math.max(4, maxLength - tailLength - 1)
  return `${input.slice(0, headLength)}…${input.slice(input.length - tailLength)}`
}

/**
 * Converts straight quotes in prose strings into typographic curly quotes.
 */
export function toCurlyQuotes(text: string): string {
  return text
    .replace(/(^|[\s(\[{])"/g, '$1“')
    .replace(/"/g, '”')
    .replace(/(^|[\s(\[{])'/g, '$1‘')
    .replace(/'/g, '’')
}
