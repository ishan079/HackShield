import { failure } from '@/server/app'
import { CTFdRequestError, getCTFdPublicJson } from '@/server/ctfd/client'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(
  _request: Request,
  context: { params: Promise<{ teamId: string }> }
): Promise<Response> {
  const { teamId } = await context.params
  if (!/^\d+$/.test(teamId)) {
    return Response.json(failure('INVALID_REQUEST', 'Team ID must be numeric.'), { status: 400 })
  }

  try {
    const response = await getCTFdPublicJson(`/api/v1/teams/${teamId}`)
    return new Response(response.body, {
      status: response.status,
      headers: {
        'Content-Type': response.headers.get('content-type') ?? 'application/json',
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
      },
    })
  } catch (error) {
    console.error(error instanceof CTFdRequestError ? error.message : error)
    return Response.json(failure('CTFD_UNAVAILABLE', 'CTFd team details are temporarily unavailable.'), { status: 502 })
  }
}
