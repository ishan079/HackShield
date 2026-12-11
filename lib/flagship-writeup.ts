export const WRITEUP_MAX_BYTES = 12 * 1024 * 1024
export const WRITEUP_CHUNK_BYTES = 3 * 1024 * 1024

export function writeupFilename(teamName: string): string {
  return teamName.trim().replace(/[\s/\\:*?"<>|]+/g, '_') + '.pdf'
}
