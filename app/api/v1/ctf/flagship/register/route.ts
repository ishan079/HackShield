import { getPrisma } from '@/lib/prisma'
import { failure, success, validationFailure } from '@/server/app'
import { flagshipRegistrationSchema, getFlagshipRedundancyChecks } from '@/server/flagship'
import {
  DuplicateFlagshipRegistrationError,
  FlagshipRegistrationRepository,
} from '@/server/repositories/flagship-registration-repository'

export const runtime = 'nodejs'

export async function POST(request: Request): Promise<Response> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json(failure('INVALID_REQUEST', 'The request body is not valid JSON.'), { status: 400 })
  }
  const parsed = flagshipRegistrationSchema.safeParse(body)
  if (!parsed.success) return Response.json(validationFailure(parsed.error), { status: 422 })

  const repository = new FlagshipRegistrationRepository(getPrisma())
  try {
    const registration = await repository.register(parsed.data, getFlagshipRedundancyChecks())
    console.info('Flagship registration saved', { registrationId: registration.registrationId })
    return Response.json(success(registration), { status: 201 })
  } catch (error) {
    if (error instanceof DuplicateFlagshipRegistrationError) {
      return Response.json(failure('ALREADY_REGISTERED', error.message), { status: 409 })
    }
    console.error('Flagship registration could not be saved.')
    return Response.json(failure('INTERNAL_ERROR', 'An unexpected server error occurred.'), { status: 500 })
  }
}
