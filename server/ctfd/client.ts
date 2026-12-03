const CTFD_BASE_URL = 'https://hackshieldctf.tech'
const CTFD_TIMEOUT_MS = 10_000

export class CTFdConfigurationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CTFdConfigurationError'
  }
}

export class CTFdRequestError extends Error {
  constructor(message: string, readonly statusCode?: number) {
    super(message)
    this.name = 'CTFdRequestError'
  }
}

export interface CTFdConfig {
  apiToken: string
  baseUrl: string
}

interface CTFdApiResponse {
  success?: boolean
  data?: { id?: string | number }
  message?: string
}

export interface CreateCTFdUserInput {
  name: string
  email: string
  password: string
}

export function getCTFdConfig(environment: NodeJS.ProcessEnv = process.env): CTFdConfig {
  const apiToken = environment.CTFD_API_TOKEN?.trim()
  if (!apiToken) throw new CTFdConfigurationError('CTFD_API_TOKEN is not configured.')
  return { apiToken, baseUrl: CTFD_BASE_URL }
}

function endpoint(config: Pick<CTFdConfig, 'baseUrl'>, path: string): string {
  return `${config.baseUrl.replace(/\/$/, '')}${path}`
}

async function readResponse(response: Response): Promise<CTFdApiResponse | null> {
  try {
    return (await response.json()) as CTFdApiResponse
  } catch {
    return null
  }
}

export async function createCTFdUser(
  input: CreateCTFdUserInput,
  config: CTFdConfig = getCTFdConfig(),
  fetchImpl: typeof fetch = fetch
): Promise<{ id: string }> {
  let response: Response
  try {
    response = await fetchImpl(endpoint(config, '/api/v1/users'), {
      method: 'POST',
      headers: {
        Authorization: `Token ${config.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...input, type: 'user', change_password: true }),
      signal: AbortSignal.timeout(CTFD_TIMEOUT_MS),
    })
  } catch (error) {
    throw new CTFdRequestError(error instanceof Error ? error.message : 'Could not reach CTFd.')
  }

  const body = await readResponse(response)
  if (response.status !== 200 || body?.success !== true) {
    throw new CTFdRequestError(
      typeof body?.message === 'string' ? body.message : 'CTFd rejected account creation.',
      response.status
    )
  }

  const userId = body.data?.id
  if (typeof userId !== 'string' && typeof userId !== 'number') {
    throw new CTFdRequestError('CTFd returned a successful response without a user ID.', response.status)
  }
  return { id: String(userId) }
}

export async function getCTFdPublicJson(
  path: string,
  fetchImpl: typeof fetch = fetch
): Promise<Response> {
  let response: Response
  try {
    response = await fetchImpl(endpoint({ baseUrl: CTFD_BASE_URL }, path), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(CTFD_TIMEOUT_MS),
    })
  } catch {
    throw new CTFdRequestError('Could not reach CTFd.')
  }

  const body = await response.text()
  return new Response(body, {
    status: response.status,
    headers: { 'Content-Type': response.headers.get('content-type') ?? 'application/json' },
  })
}
