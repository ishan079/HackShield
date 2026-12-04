import { timingSafeEqual } from 'node:crypto'
import { getPrisma } from '@/lib/prisma'
import { failure, success } from '@/server/app'
import { CTFdRequestError } from '@/server/ctfd/client'
import { syncCTFdTeamsAndScoreboard } from '@/server/ctfd/sync'
import { allowProvisioningAttempt } from '@/server/security/provisioning-rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function isAuthorized(request: Request): boolean {
  const expected = process.env.CRON_SECRET?.trim()
  const supplied = request.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1]
  if (!expected || !supplied) return false
  const expectedBuffer = Buffer.from(expected)
  const suppliedBuffer = Buffer.from(supplied)
  return expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer)
}

export async function POST(request: Request): Promise<Response> {
  if (!isAuthorized(request)) {
    return Response.json(failure('UNAUTHORIZED', 'Invalid authorization.'), { status: 401 })
  }
  const identity = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (!allowProvisioningAttempt(`sync:${identity}`)) {
    return Response.json(failure('RATE_LIMITED', 'Too many synchronization attempts. Try again later.'), { status: 429 })
  }

  try {
    return Response.json(success(await syncCTFdTeamsAndScoreboard(getPrisma())))
  } catch (error) {
    if (error instanceof CTFdRequestError) {
      console.error('Flagship CTFd synchronization failed.', {
        stage: 'ctfd',
        upstreamStatus: error.statusCode,
      })
    } else {
      const { code, errorCode } = (error ?? {}) as { code?: unknown; errorCode?: unknown }
      const prismaCode = code ?? errorCode
      let transactionFailure
      if (prismaCode === 'P2028' && error instanceof Error) {
        if (error.message.includes('Unable to start a transaction')) transactionFailure = 'start_timeout'
        if (error.message.includes('expired transaction')) transactionFailure = 'expired'
      }
      console.error('Flagship CTFd synchronization failed.', {
        stage: 'database_or_unexpected',
        ...(transactionFailure && { transactionFailure }),
        prismaCode: typeof prismaCode === 'string' && /^P\d{4}$/.test(prismaCode) ? prismaCode : undefined,
      })
    }
    return Response.json(failure('CTFD_SYNC_FAILED', 'Could not synchronize CTFd team and scoreboard data.'), { status: 502 })
  }
}
