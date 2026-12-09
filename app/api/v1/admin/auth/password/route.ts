import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getPrisma } from '@/lib/prisma'
import { failure, success, validationFailure } from '@/server/app'
import {
  getAuthenticatedAdminFromRequest,
  hashAdminPassword,
  verifyAdminPassword,
} from '@/server/security/admin-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.'),
})

export async function POST(request: Request): Promise<Response> {
  const sessionUser = await getAuthenticatedAdminFromRequest(request)
  if (!sessionUser) {
    return NextResponse.json(failure('UNAUTHORIZED', 'Admin authentication is required.'), { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(failure('INVALID_REQUEST', 'The request body is not valid JSON.'), { status: 400 })
  }

  const parsed = changePasswordSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(validationFailure(parsed.error), { status: 422 })
  }

  try {
    const prisma = getPrisma()
    const user = await prisma.adminUser.findUnique({
      where: { id: sessionUser.id },
      select: { id: true, passwordHash: true },
    })
    if (!user || !verifyAdminPassword(parsed.data.currentPassword, user.passwordHash)) {
      return NextResponse.json(failure('UNAUTHORIZED', 'Current password is incorrect.'), { status: 401 })
    }

    await prisma.adminUser.update({
      where: { id: user.id },
      data: { passwordHash: hashAdminPassword(parsed.data.newPassword) },
    })

    return NextResponse.json(success({ updated: true }))
  } catch (error) {
    console.error('Failed to update admin password:', error)
    return NextResponse.json(failure('INTERNAL_ERROR', 'Could not update password.'), { status: 500 })
  }
}
