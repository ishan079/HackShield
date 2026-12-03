import { timingSafeEqual } from 'node:crypto'
import { getPrisma } from '@/lib/prisma'
import { failure, success } from '@/server/app'
import { CTFdRequestError } from '@/server/ctfd/client'
import { syncCTFdTeamsAndScoreboard } from '@/server/ctfd/sync'
import { allowProvisioningAttempt } from '@/server/security/provisioning-rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function isAuthorized(request: Request): boolean {
  const expected = process.env.FLAGSHIP_PROVISIONING_TOKEN?.trim()
  const supplied = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim()
  if (!expected || !supplied) return false
  const expectedBuffer = Buffer.from(expected)
  const suppliedBuffer = Buffer.from(supplied)
  return expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer)
}

export async function POST(request: Request): Promise<Response> {
  if (!isAuthorized(request)) {
    return Response.json(failure('UNAUTHORIZED', 'A valid provisioning token is required.'), { status: 401 })
  }
  const identity = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (!allowProvisioningAttempt(`sync:${identity}`)) {
    return Response.json(failure('RATE_LIMITED', 'Too many synchronization attempts. Try again later.'), { status: 429 })
  }

  try {
    return Response.json(success(await syncCTFdTeamsAndScoreboard(getPrisma())))
  } catch (error) {
    console.error(error instanceof CTFdRequestError ? error.message : error)
    return Response.json(failure('CTFD_SYNC_FAILED', 'Could not synchronize CTFd team and scoreboard data.'), { status: 502 })
  }
}
