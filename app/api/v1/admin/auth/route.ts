import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getPrisma } from '@/lib/prisma'
import { failure, success, validationFailure } from '@/server/app'
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_MS,
  allowAdminLoginAttempt,
  createAdminSessionCookieValue,
  getAdminSessionSecret,
  getAuthenticatedAdminFromCookieValue,
  getPendingBootstrapUsernames,
  hasOwnerAccount,
  isBootstrapAdminUsername,
  normalizeAdminUsername,
  verifyAdminPassword,
} from '@/server/security/admin-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required.'),
  password: z.string().min(1, 'Password is required.'),
})

export async function GET(): Promise<Response> {
  const cookieStore = await cookies()
  const sessionCookie = cookieStore.get(ADMIN_SESSION_COOKIE)?.value
  const [hasOwner, user, pendingSetupUsernames] = await Promise.all([
    hasOwnerAccount(),
    getAuthenticatedAdminFromCookieValue(sessionCookie),
    getPendingBootstrapUsernames(),
  ])

  return NextResponse.json(
    success({
      hasOwner,
      authenticated: Boolean(user),
      user,
      pendingSetupUsernames,
    })
  )
}

export async function POST(request: Request): Promise<Response> {
  const identity =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip')?.trim() ||
    'unknown'

  if (!allowAdminLoginAttempt(identity)) {
    return NextResponse.json(
      failure('RATE_LIMITED', 'Too many login attempts. Please wait a few minutes and try again.'),
      { status: 429 }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(failure('INVALID_REQUEST', 'The request body is not valid JSON.'), { status: 400 })
  }

  const parsed = loginSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(validationFailure(parsed.error), { status: 422 })
  }

  const usernameNormalized = normalizeAdminUsername(parsed.data.username)
  const password = parsed.data.password

  try {
    const user = await getPrisma().adminUser.findUnique({
      where: { usernameNormalized },
      select: { id: true, username: true, passwordHash: true, role: true },
    })

    if (!user) {
      if (isBootstrapAdminUsername(usernameNormalized)) {
        return NextResponse.json(
          failure(
            'PASSWORD_SETUP_REQUIRED',
            `First-time login for ${usernameNormalized}. Please set your password.`
          ),
          { status: 403 }
        )
      }
      return NextResponse.json(failure('UNAUTHORIZED', 'Invalid username or password.'), { status: 401 })
    }

    if (!verifyAdminPassword(password, user.passwordHash)) {
      return NextResponse.json(failure('UNAUTHORIZED', 'Invalid username or password.'), { status: 401 })
    }

    const sessionValue = createAdminSessionCookieValue(user.id, getAdminSessionSecret())
    const response = NextResponse.json(
      success({
        authenticated: true,
        user: {
          id: user.id,
          username: user.username,
          role: user.role === 'OWNER' ? 'OWNER' : 'ADMIN',
        },
      })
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
    console.error('Admin login failed:', error)
    return NextResponse.json(failure('INTERNAL_ERROR', 'Could not complete sign in.'), { status: 500 })
  }
}

export async function DELETE(): Promise<Response> {
  const response = NextResponse.json(success({ authenticated: false, user: null }))
  response.cookies.set(ADMIN_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
  return response
}
