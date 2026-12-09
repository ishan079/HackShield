import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getPrisma } from '@/lib/prisma'
import { failure, success, validationFailure } from '@/server/app'
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_MS,
  OWNER_USERNAME,
  createAdminSessionCookieValue,
  getAdminSessionSecret,
  hashAdminPassword,
} from '@/server/security/admin-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const setupSchema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
})

export async function POST(request: Request): Promise<Response> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(failure('INVALID_REQUEST', 'The request body is not valid JSON.'), { status: 400 })
  }

  const parsed = setupSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(validationFailure(parsed.error), { status: 422 })
  }

  try {
    const prisma = getPrisma()
    const existingOwner = await prisma.adminUser.findFirst({
      where: { role: 'OWNER' },
      select: { id: true },
    })
    if (existingOwner) {
      return NextResponse.json(
        failure('ALREADY_CONFIGURED', 'Owner account is already set up. Please sign in.'),
        { status: 409 }
      )
    }

    const owner = await prisma.adminUser.create({
      data: {
        username: OWNER_USERNAME,
        usernameNormalized: OWNER_USERNAME,
        passwordHash: hashAdminPassword(parsed.data.password),
        role: 'OWNER',
      },
      select: { id: true, username: true, role: true },
    })

    const sessionValue = createAdminSessionCookieValue(owner.id, getAdminSessionSecret())
    const response = NextResponse.json(
      success({
        authenticated: true,
        user: {
          id: owner.id,
          username: owner.username,
          role: 'OWNER' as const,
        },
      }),
      { status: 201 }
    )
    const isHttps =
      request.headers.get('x-forwarded-proto') === 'https' || request.url.startsWith('https://')
    response.cookies.set(ADMIN_SESSION_COOKIE, sessionValue, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps,
      path: '/',
      maxAge: Math.floor(ADMIN_SESSION_TTL_MS / 1000),
    })
    return response
  } catch (error) {
    console.error('Owner setup failed:', error)
    return NextResponse.json(failure('INTERNAL_ERROR', 'Could not create owner account.'), { status: 500 })
  }
}
