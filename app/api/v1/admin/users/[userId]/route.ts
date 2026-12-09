import { NextResponse } from 'next/server'
import { getPrisma } from '@/lib/prisma'
import { failure, success } from '@/server/app'
import { getAuthenticatedAdminFromRequest } from '@/server/security/admin-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function DELETE(
  request: Request,
  context: { params: Promise<{ userId: string }> }
): Promise<Response> {
  const sessionUser = await getAuthenticatedAdminFromRequest(request)
  if (!sessionUser) {
    return NextResponse.json(failure('UNAUTHORIZED', 'Admin authentication is required.'), { status: 401 })
  }
  if (sessionUser.role !== 'OWNER') {
    return NextResponse.json(failure('FORBIDDEN', 'Only the owner can remove admin users.'), { status: 403 })
  }

  const { userId } = await context.params
  if (!userId || userId === sessionUser.id) {
    return NextResponse.json(failure('INVALID_REQUEST', 'You cannot delete the owner account.'), { status: 400 })
  }

  try {
    const prisma = getPrisma()
    const target = await prisma.adminUser.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    })
    if (!target) {
      return NextResponse.json(failure('NOT_FOUND', 'Admin user not found.'), { status: 404 })
    }
    if (target.role === 'OWNER') {
      return NextResponse.json(failure('FORBIDDEN', 'Owner accounts cannot be deleted.'), { status: 403 })
    }

    await prisma.adminUser.delete({ where: { id: userId } })
    return NextResponse.json(success({ deleted: true, id: userId }))
  } catch (error) {
    console.error('Failed to delete admin user:', error)
    return NextResponse.json(failure('INTERNAL_ERROR', 'Could not delete admin user.'), { status: 500 })
  }
}
