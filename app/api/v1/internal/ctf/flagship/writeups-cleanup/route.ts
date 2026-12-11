import { getPrisma } from '@/lib/prisma'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response(null, { status: 401 })
  }

  const { count } = await getPrisma().flagshipWriteupUpload.deleteMany({
    where: { expiresAt: { lte: new Date() } },
  })
  return Response.json({ deleted: count })
}
