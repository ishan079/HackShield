import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WRITEUP_CHUNK_BYTES, WRITEUP_MAX_BYTES } from '@/lib/flagship-writeup'

const prisma = vi.hoisted(() => ({
  flagshipRegistration: { findMany: vi.fn() },
  cTFdTeam: { findMany: vi.fn() },
  flagshipWriteup: { findUnique: vi.fn(), create: vi.fn() },
  flagshipWriteupUpload: {
    createManyAndReturn: vi.fn(),
    deleteMany: vi.fn(),
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    updateMany: vi.fn(),
  },
  flagshipWriteupChunk: { upsert: vi.fn() },
  $transaction: vi.fn(),
}))
vi.mock('@/lib/prisma', () => ({ getPrisma: () => prisma }))

import { DELETE, PATCH, POST, PUT } from '@/app/api/v1/ctf/flagship/writeups/route'

const endpoint = 'https://hackshield.stciitphybrid.in/api/v1/ctf/flagship/writeups'
const details = {
  teamName: 'Red Team',
  leaderName: 'Example Captain',
  rollNumber: '2401CS01',
  filename: 'Red_Team.pdf',
  size: WRITEUP_MAX_BYTES,
}

function startRequest(body = details) {
  return new Request(endpoint, { method: 'POST', body: JSON.stringify(body) })
}

function pdf(size: number) {
  const bytes = new Uint8Array(size)
  const encoder = new TextEncoder()
  bytes.set(encoder.encode('%PDF-1.7\n'))
  bytes.set(encoder.encode('%%EOF\n'), size - 6)
  return bytes
}

describe('flagship write-up submissions', () => {
  const id = randomUUID()
  const uploadHeaders = { 'X-Writeup-Upload': id }
  const upload = {
    id,
    teamId: 25,
    teamName: details.teamName,
    filename: details.filename,
    size: details.size,
    expiresAt: new Date(Date.now() + 60_000),
    forwarding: false,
  }

  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('FLAGSHIP_WRITEUPS_ENABLED', 'true')
    vi.stubEnv('WRITEUP_TOKEN', 'fake-server-token')
    prisma.flagshipRegistration.findMany.mockResolvedValue([{ ctfdUserId: '42' }])
    prisma.cTFdTeam.findMany.mockResolvedValue([{ id: upload.teamId, name: upload.teamName }])
    prisma.flagshipWriteup.findUnique.mockResolvedValue(null)
    prisma.flagshipWriteupUpload.createManyAndReturn.mockResolvedValue([{ id }])
    prisma.flagshipWriteupUpload.updateMany.mockResolvedValue({ count: 1 })
    prisma.flagshipWriteupUpload.deleteMany.mockResolvedValue({ count: 1 })
    prisma.flagshipWriteupUpload.findUnique.mockResolvedValue(upload)
    prisma.$transaction.mockImplementation((callback) => callback(prisma))
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('hides every submission action when the flag is false', async () => {
    vi.stubEnv('FLAGSHIP_WRITEUPS_ENABLED', 'false')
    const responses = await Promise.all([
      POST(startRequest()),
      PUT(new Request(endpoint, { method: 'PUT' })),
      PATCH(new Request(endpoint, { method: 'PATCH' })),
      DELETE(new Request(endpoint, { method: 'DELETE' })),
    ])
    expect(responses.map(({ status }) => status)).toEqual([404, 404, 404, 404])
    expect(prisma.flagshipRegistration.findMany).not.toHaveBeenCalled()
  })

  it('rejects incorrect filenames, oversize files, and teams that have already submitted', async () => {
    expect((await POST(startRequest({ ...details, filename: 'other.pdf' }))).status).toBe(400)
    expect((await POST(startRequest({ ...details, size: WRITEUP_MAX_BYTES + 1 }))).status).toBe(400)
    prisma.flagshipWriteup.findUnique.mockResolvedValue({ teamId: upload.teamId })
    expect((await POST(startRequest())).status).toBe(409)
    expect(prisma.flagshipWriteupUpload.createManyAndReturn).not.toHaveBeenCalled()
  })

  it('forwards a 12 MiB file in one multipart POST and records the confirmed receipt', async () => {
    const start = await POST(startRequest())
    expect(start.status).toBe(201)
    expect(await start.json()).toEqual({ uploadId: id })

    const bytes = pdf(details.size)
    for (let offset = 0; offset < bytes.length; offset += WRITEUP_CHUNK_BYTES) {
      const result = await PUT(new Request(endpoint, {
        method: 'PUT',
        headers: { ...uploadHeaders, 'X-Writeup-Part': String(offset / WRITEUP_CHUNK_BYTES) },
        body: bytes.slice(offset, offset + WRITEUP_CHUNK_BYTES),
      }))
      expect(result.status).toBe(204)
    }
    const chunks = prisma.flagshipWriteupChunk.upsert.mock.calls.map(([{ create }]) => create)
    prisma.flagshipWriteupUpload.findUniqueOrThrow.mockResolvedValue({ ...upload, chunks })

    const storage = vi.fn(async (url: string, options: RequestInit) => {
      expect(url).toBe('https://writeup.hackshieldctf.tech/api/v1/documents')
      expect(options.method).toBe('POST')
      expect(options.headers).toEqual({ Authorization: 'Bearer fake-server-token' })
      const file = (options.body as FormData).get('file') as File
      expect(file.name).toBe(details.filename)
      expect(file.type).toBe('application/pdf')
      expect(Buffer.from(await file.arrayBuffer()).equals(Buffer.from(bytes))).toBe(true)
      expect(prisma.flagshipWriteup.create).not.toHaveBeenCalled()
      return Response.json({ filename: 'Red_Team(1).pdf', size: bytes.length }, { status: 201 })
    })
    vi.stubGlobal('fetch', storage)

    const result = await PATCH(new Request(endpoint, { method: 'PATCH', headers: uploadHeaders }))
    expect(result.status).toBe(201)
    expect(await result.json()).toEqual({ submitted: true })
    expect(storage).toHaveBeenCalledTimes(1)
    expect(prisma.flagshipWriteup.create).toHaveBeenCalledWith({
      data: { teamId: 25, teamName: 'Red Team', filename: 'Red_Team(1).pdf', size: details.size },
    })
    expect(prisma.flagshipWriteupUpload.deleteMany).toHaveBeenCalledWith({ where: { id } })
  })

  it('leaves the team unsubmitted when storage rejects the PDF', async () => {
    const bytes = pdf(64)
    prisma.flagshipWriteupUpload.findUniqueOrThrow.mockResolvedValue({
      ...upload, size: bytes.length, chunks: [{ part: 0, data: bytes }],
    })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({}, { status: 503 })))

    const result = await PATCH(new Request(endpoint, { method: 'PATCH', headers: uploadHeaders }))
    expect(result.status).toBe(502)
    expect(prisma.flagshipWriteup.create).not.toHaveBeenCalled()
    expect(prisma.flagshipWriteupUpload.deleteMany).toHaveBeenCalledWith({ where: { id } })
  })
})
