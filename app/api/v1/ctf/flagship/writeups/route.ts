import { z } from 'zod'
import { getPrisma } from '@/lib/prisma'
import { WRITEUP_CHUNK_BYTES, WRITEUP_MAX_BYTES, writeupFilename } from '@/lib/flagship-writeup'

export const runtime = 'nodejs'
export const maxDuration = 60

const STORAGE_URL = 'https://writeup.hackshieldctf.tech/api/v1/documents'
const UPLOAD_TTL_MS = 15 * 60_000
const submissionSchema = z.object({
  leaderName: z.string().trim().min(1).max(150),
  rollNumber: z.string().trim().min(1).max(100),
  teamName: z.string().trim().min(1).max(150),
  filename: z.string().max(200),
  size: z.number().int().min(5).max(WRITEUP_MAX_BYTES),
})
const uploadIdSchema = z.uuid()
const storageReceiptSchema = z.object({
  filename: z.string().min(1).max(255).optional(),
  savedFilename: z.string().min(1).max(255).optional(),
  saved_filename: z.string().min(1).max(255).optional(),
  size: z.number().int().positive().optional(),
  size_bytes: z.number().int().positive().optional(),
})

function error(message: string, status: number) {
  return Response.json({ error: message }, { status })
}

function isEnabled() {
  return process.env.FLAGSHIP_WRITEUPS_ENABLED === 'true'
}

function getUploadId(request: Request) {
  return uploadIdSchema.safeParse(request.headers.get('x-writeup-upload'))
}

export async function POST(request: Request) {
  if (!isEnabled()) return error('Not found.', 404)
  if (!process.env.WRITEUP_TOKEN?.trim()) return error('Write-up storage is temporarily unavailable.', 503)

  const parsed = submissionSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return error('Enter your team details and select a PDF up to 12 MiB.', 400)
  const { teamName, leaderName, rollNumber, filename, size } = parsed.data
  const expectedFilename = writeupFilename(teamName)
  if (filename !== expectedFilename) return error(`Name your PDF exactly ${expectedFilename}.`, 400)

  const prisma = getPrisma()
  const registrations = await prisma.flagshipRegistration.findMany({
    where: {
      fullName: { equals: leaderName, mode: 'insensitive' },
      rollNumber: { equals: rollNumber, mode: 'insensitive' },
      status: 'REGISTERED',
      ctfdUserId: { not: null },
    },
    select: { ctfdUserId: true },
  })
  const captainIds = registrations.flatMap(({ ctfdUserId }) => ctfdUserId ? [ctfdUserId] : [])
  const teams = await prisma.cTFdTeam.findMany({
    where: { name: { equals: teamName, mode: 'insensitive' }, captainUserId: { in: captainIds } },
    select: { id: true, name: true },
    take: 2,
  })
  if (teams.length !== 1) return error('The team and leader details do not match a synced CTFd team.', 400)
  const [team] = teams
  if (filename !== writeupFilename(team.name)) {
    return error(`Name your PDF exactly ${writeupFilename(team.name)} using your CTFd team name.`, 400)
  }

  const now = new Date()
  await prisma.flagshipWriteupUpload.deleteMany({ where: { expiresAt: { lte: now } } })
  if (await prisma.flagshipWriteup.findUnique({ where: { teamId: team.id } })) {
    return error('This team has already submitted its write-up.', 409)
  }
  const created = await prisma.flagshipWriteupUpload.createManyAndReturn({
    data: { teamId: team.id, teamName: team.name, filename, size, expiresAt: new Date(+now + UPLOAD_TTL_MS) },
    select: { id: true },
    skipDuplicates: true,
  })
  if (!created.length) return error('An upload is already in progress for this team.', 409)
  return Response.json({ uploadId: created[0].id }, { status: 201 })
}

async function readChunk(request: Request, size: number) {
  const reader = request.body?.getReader()
  if (!reader) return null
  const bytes = new Uint8Array(size)
  let offset = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) return offset === size ? bytes : null
      if (offset + value.length > size) {
        await reader.cancel()
        return null
      }
      bytes.set(value, offset)
      offset += value.length
    }
  } catch {
    return null
  } finally {
    reader.releaseLock()
  }
}

export async function PUT(request: Request) {
  if (!isEnabled()) return error('Not found.', 404)
  const id = getUploadId(request)
  const part = Number(request.headers.get('x-writeup-part') ?? NaN)
  if (!id.success || !Number.isInteger(part) || part < 0 || part >= Math.ceil(WRITEUP_MAX_BYTES / WRITEUP_CHUNK_BYTES)) {
    return error('Invalid upload part.', 400)
  }

  const prisma = getPrisma()
  const upload = await prisma.flagshipWriteupUpload.findUnique({
    where: { id: id.data },
    select: { size: true, expiresAt: true, forwarding: true },
  })
  if (!upload || upload.forwarding || upload.expiresAt <= new Date()) return error('The upload has expired or is closed.', 409)

  const size = Math.min(WRITEUP_CHUNK_BYTES, upload.size - part * WRITEUP_CHUNK_BYTES)
  const data = size > 0 ? await readChunk(request, size) : null
  if (!data) return error('The upload part has an invalid size.', 400)

  const stored = await prisma.$transaction(async (tx) => {
    const now = new Date()
    const claimed = await tx.flagshipWriteupUpload.updateMany({
      where: { id: id.data, forwarding: false, expiresAt: { gt: now } },
      data: { expiresAt: new Date(+now + UPLOAD_TTL_MS) },
    })
    if (!claimed.count) return false
    await tx.flagshipWriteupChunk.upsert({
      where: { uploadId_part: { uploadId: id.data, part } },
      create: { uploadId: id.data, part, data },
      update: { data },
    })
    return true
  })
  return stored ? new Response(null, { status: 204 }) : error('The upload has expired or is closed.', 409)
}

export async function PATCH(request: Request) {
  if (!isEnabled()) return error('Not found.', 404)
  const token = process.env.WRITEUP_TOKEN?.trim()
  if (!token) return error('Write-up storage is temporarily unavailable.', 503)
  const id = getUploadId(request)
  if (!id.success) return error('Invalid upload.', 400)

  const prisma = getPrisma()
  const now = new Date()
  const claimed = await prisma.flagshipWriteupUpload.updateMany({
    where: { id: id.data, forwarding: false, expiresAt: { gt: now } },
    data: { forwarding: true, expiresAt: new Date(+now + UPLOAD_TTL_MS) },
  })
  if (!claimed.count) return error('The upload has expired or is closed.', 409)

  try {
    const upload = await prisma.flagshipWriteupUpload.findUniqueOrThrow({
      where: { id: id.data },
      include: { chunks: { orderBy: { part: 'asc' } } },
    })
    if (await prisma.flagshipWriteup.findUnique({ where: { teamId: upload.teamId } })) {
      return error('This team has already submitted its write-up.', 409)
    }

    const bytes = new Uint8Array(upload.size)
    let offset = 0
    for (const [part, chunk] of upload.chunks.entries()) {
      const expectedSize = Math.min(WRITEUP_CHUNK_BYTES, upload.size - offset)
      if (chunk.part !== part || expectedSize <= 0 || chunk.data.length !== expectedSize) {
        return error('The upload is incomplete. Please select the file and try again.', 400)
      }
      bytes.set(chunk.data, offset)
      offset += chunk.data.length
    }
    const decoder = new TextDecoder()
    const header = decoder.decode(bytes.subarray(0, 5))
    const trailer = decoder.decode(bytes.subarray(-1024)).trimEnd()
    if (offset !== upload.size || header !== '%PDF-' || !trailer.endsWith('%%EOF')) {
      return error('Only complete PDF files are accepted.', 400)
    }

    const form = new FormData()
    form.append('file', new Blob([bytes], { type: 'application/pdf' }), upload.filename)
    const response = await fetch(STORAGE_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
    })
    if (!response.ok) return error('The storage server could not accept the file. Please try again.', 502)
    const receipt = storageReceiptSchema.safeParse(await response.json().catch(() => null))
    if (!receipt.success) return error('The storage server did not confirm the upload.', 502)
    const filename = receipt.data.savedFilename ?? receipt.data.saved_filename ?? receipt.data.filename
    const size = receipt.data.size ?? receipt.data.size_bytes
    if (!filename || size !== upload.size) {
      return error('The storage server did not confirm the upload. Please contact HackShield if this repeats.', 502)
    }

    await prisma.flagshipWriteup.create({
      data: { teamId: upload.teamId, teamName: upload.teamName, filename, size },
    })
    return Response.json({ submitted: true }, { status: 201 })
  } catch {
    console.error('Flagship write-up forwarding or recording failed.')
    return error('Submission could not be confirmed. Please try again or contact HackShield.', 502)
  } finally {
    await prisma.flagshipWriteupUpload.deleteMany({ where: { id: id.data } }).catch(() => {
      console.error('Flagship write-up staging cleanup failed.')
    })
  }
}

export async function DELETE(request: Request) {
  if (!isEnabled()) return error('Not found.', 404)
  const id = getUploadId(request)
  if (!id.success) return error('Invalid upload.', 400)
  await getPrisma().flagshipWriteupUpload.deleteMany({ where: { id: id.data, forwarding: false } })
  return new Response(null, { status: 204 })
}
