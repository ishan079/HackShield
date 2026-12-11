import { NextResponse } from 'next/server'
import { getPrisma } from '@/lib/prisma'
import { failure, success } from '@/server/app'
import {
  getAuthenticatedAdminFromRequest,
  isBearerAdminAuthorized,
} from '@/server/security/admin-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export interface AdminFlagshipRegistrationItem {
  id: string
  fullName: string
  rollNumber: string
  subject: string
  semester: number
  mobileNumber: string
  email: string
  ctfdUsername: string
  ctfdUserId: string | null
  ctfdProvisionedAt: string | null
  credentialsEmailSentAt: string | null
  resendEmailId: string | null
  status: string
  provisioningState: 'emailed' | 'needs_review' | 'pending'
  registeredAt: string
}

export interface AdminMiniSprintRegistrationItem {
  id: string
  sprintId: string
  sprintTitle: string
  fullName: string | null
  rollNumber: string | null
  subject: string | null
  semester: number | null
  mobileNumber: string | null
  email: string
  pwnUsername: string
  status: string
  registeredAt: string
}

export interface AdminWriteupTeam {
  id: number
  name: string
  submitted: boolean
}

export interface AdminRegistrationsPayload {
  flagship: AdminFlagshipRegistrationItem[]
  miniSprints: AdminMiniSprintRegistrationItem[]
  writeups: { teams: AdminWriteupTeam[]; submitted: number }
  stats: {
    flagship: {
      total: number
      emailed: number
      pendingProvision: number
      needsReview: number
      active: number
    }
    miniSprints: {
      total: number
      active: number
    }
  }
  fetchedAt: string
}

function getProvisioningState(row: {
  ctfdUserId: string | null
  ctfdProvisionedAt: Date | null
  credentialsEmailSentAt: Date | null
}): 'emailed' | 'needs_review' | 'pending' {
  if (row.credentialsEmailSentAt) return 'emailed'
  if (row.ctfdProvisionedAt || row.ctfdUserId) return 'needs_review'
  return 'pending'
}

export async function GET(request: Request): Promise<Response> {
  const user = await getAuthenticatedAdminFromRequest(request)
  if (!user && !isBearerAdminAuthorized(request)) {
    return NextResponse.json(failure('UNAUTHORIZED', 'Admin authentication is required.'), { status: 401 })
  }

  try {
    const prisma = getPrisma()
    const [flagshipRows, miniSprintRows, teams, submissions] = await Promise.all([
      prisma.flagshipRegistration.findMany({
        orderBy: [{ registeredAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          fullName: true,
          rollNumber: true,
          subject: true,
          semester: true,
          mobileNumber: true,
          email: true,
          ctfdUsername: true,
          ctfdUserId: true,
          ctfdProvisionedAt: true,
          credentialsEmailSentAt: true,
          resendEmailId: true,
          status: true,
          registeredAt: true,
        },
      }),
      prisma.miniSprintRegistration.findMany({
        orderBy: [{ registeredAt: 'desc' }],
        select: {
          id: true,
          sprintId: true,
          fullName: true,
          rollNumber: true,
          subject: true,
          semester: true,
          mobileNumber: true,
          email: true,
          pwnUsername: true,
          status: true,
          registeredAt: true,
          sprint: {
            select: { title: true },
          },
        },
      }),
      prisma.cTFdTeam.findMany({ select: { id: true, name: true } }),
      prisma.flagshipWriteup.findMany({ select: { teamId: true, teamName: true } }),
    ])

    let emailed = 0
    let pendingProvision = 0
    let needsReview = 0
    let flagshipActive = 0

    const flagship: AdminFlagshipRegistrationItem[] = flagshipRows.map((row) => {
      const provisioningState = getProvisioningState(row)
      if (provisioningState === 'emailed') emailed += 1
      else if (provisioningState === 'needs_review') needsReview += 1
      else pendingProvision += 1

      if (row.status === 'REGISTERED') flagshipActive += 1

      return {
        id: row.id,
        fullName: row.fullName,
        rollNumber: row.rollNumber,
        subject: row.subject,
        semester: row.semester,
        mobileNumber: row.mobileNumber,
        email: row.email,
        ctfdUsername: row.ctfdUsername,
        ctfdUserId: row.ctfdUserId,
        ctfdProvisionedAt: row.ctfdProvisionedAt ? row.ctfdProvisionedAt.toISOString() : null,
        credentialsEmailSentAt: row.credentialsEmailSentAt ? row.credentialsEmailSentAt.toISOString() : null,
        resendEmailId: row.resendEmailId,
        status: row.status,
        provisioningState,
        registeredAt: row.registeredAt.toISOString(),
      }
    })

    let miniActive = 0
    const miniSprints: AdminMiniSprintRegistrationItem[] = miniSprintRows.map((row) => {
      if (row.status === 'REGISTERED') miniActive += 1
      return {
        id: row.id,
        sprintId: row.sprintId,
        sprintTitle: row.sprint.title,
        fullName: row.fullName,
        rollNumber: row.rollNumber,
        subject: row.subject,
        semester: row.semester,
        mobileNumber: row.mobileNumber,
        email: row.email,
        pwnUsername: row.pwnUsername,
        status: row.status,
        registeredAt: row.registeredAt.toISOString(),
      }
    })

    const submittedTeams = new Map(submissions.map(({ teamId, teamName }) => [teamId, teamName]))
    const teamNames = new Map(submittedTeams)
    for (const { id, name } of teams) teamNames.set(id, name)
    const writeupTeams = Array.from(teamNames, ([id, name]) => ({ id, name, submitted: submittedTeams.has(id) }))
      .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id)

    const payload: AdminRegistrationsPayload = {
      flagship,
      miniSprints,
      writeups: { teams: writeupTeams, submitted: submissions.length },
      stats: {
        flagship: {
          total: flagship.length,
          emailed,
          pendingProvision,
          needsReview,
          active: flagshipActive,
        },
        miniSprints: {
          total: miniSprints.length,
          active: miniActive,
        },
      },
      fetchedAt: new Date().toISOString(),
    }

    return NextResponse.json(success(payload))
  } catch (error) {
    console.error('Failed to load admin registrations:', error)
    return NextResponse.json(
      failure('INTERNAL_ERROR', 'Could not load registrations from the database.'),
      { status: 500 }
    )
  }
}
