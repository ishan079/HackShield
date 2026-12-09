import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getPrisma } from '@/lib/prisma'
import { failure, success, validationFailure } from '@/server/app'
import {
  getAuthenticatedAdminFromRequest,
  hashAdminPassword,
  normalizeAdminUsername,
} from '@/server/security/admin-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const createAdminUserSchema = z.object({
  username: z.string().trim().min(2, 'Username must be at least 2 characters.').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
})

export async function GET(request: Request): Promise<Response> {
  const sessionUser = await getAuthenticatedAdminFromRequest(request)
  if (!sessionUser) {
    return NextResponse.json(failure('UNAUTHORIZED', 'Admin authentication is required.'), { status: 401 })
  }
  if (sessionUser.role !== 'OWNER') {
    return NextResponse.json(failure('FORBIDDEN', 'Only the owner can manage admin users.'), { status: 403 })
  }

  try {
    const users = await getPrisma().adminUser.findMany({
      orderBy: [{ createdAt: 'asc' }],
      select: {
        id: true,
        username: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    return NextResponse.json(
      success({
        users: users.map((user) => ({
          id: user.id,
          username: user.username,
          role: user.role === 'OWNER' ? 'OWNER' : 'ADMIN',
          createdAt: user.createdAt.toISOString(),
          updatedAt: user.updatedAt.toISOString(),
        })),
      })
    )
  } catch (error) {
    console.error('Failed to list admin users:', error)
    return NextResponse.json(failure('INTERNAL_ERROR', 'Could not load admin users.'), { status: 500 })
  }
}

export async function POST(request: Request): Promise<Response> {
  const sessionUser = await getAuthenticatedAdminFromRequest(request)
  if (!sessionUser) {
    return NextResponse.json(failure('UNAUTHORIZED', 'Admin authentication is required.'), { status: 401 })
  }
  if (sessionUser.role !== 'OWNER') {
    return NextResponse.json(failure('FORBIDDEN', 'Only the owner can add admin users.'), { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(failure('INVALID_REQUEST', 'The request body is not valid JSON.'), { status: 400 })
  }

  const parsed = createAdminUserSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(validationFailure(parsed.error), { status: 422 })
  }

  const username = parsed.data.username.trim()
  const usernameNormalized = normalizeAdminUsername(username)

  try {
    const prisma = getPrisma()
    const existing = await prisma.adminUser.findUnique({
      where: { usernameNormalized },
      select: { id: true },
    })
    if (existing) {
      return NextResponse.json(
        failure('CONFLICT', 'An admin user with that username already exists.'),
        { status: 409 }
      )
    }

    const created = await prisma.adminUser.create({
      data: {
        username,
        usernameNormalized,
        passwordHash: hashAdminPassword(parsed.data.password),
        role: 'ADMIN',
      },
      select: {
        id: true,
        username: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    return NextResponse.json(
      success({
        user: {
          id: created.id,
          username: created.username,
          role: created.role === 'OWNER' ? 'OWNER' : 'ADMIN',
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      }),
      { status: 201 }
    )
  } catch (error) {
    console.error('Failed to create admin user:', error)
    return NextResponse.json(failure('INTERNAL_ERROR', 'Could not create admin user.'), { status: 500 })
  }
}
