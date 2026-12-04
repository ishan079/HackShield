import { timingSafeEqual } from 'node:crypto'

export function isProvisioningAuthorized(request: Request): boolean {
  const expected = process.env.FLAGSHIP_PROVISIONING_TOKEN?.trim()
  const supplied = request.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1]
  if (!expected || !supplied) return false

  const expectedBuffer = Buffer.from(expected)
  const suppliedBuffer = Buffer.from(supplied)
  return expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer)
}
