import { failure } from '@/server/app'
import { CTFdRequestError, getCTFdPublicJson } from '@/server/ctfd/client'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(): Promise<Response> {
  try {
    const response = await getCTFdPublicJson('/api/v1/scoreboard')
    return new Response(response.body, {
      status: response.status,
      headers: {
        'Content-Type': response.headers.get('content-type') ?? 'application/json',
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
      },
    })
  } catch (error) {
    console.error(error instanceof CTFdRequestError ? error.message : error)
    return Response.json(failure('CTFD_UNAVAILABLE', 'The CTFd scoreboard is temporarily unavailable.'), { status: 502 })
  }
}
