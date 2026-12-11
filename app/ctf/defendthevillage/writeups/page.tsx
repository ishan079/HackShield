import { notFound } from 'next/navigation'
import WriteupForm from './WriteupForm'

export const dynamic = 'force-dynamic'

export default function WriteupsPage() {
  if (process.env.FLAGSHIP_WRITEUPS_ENABLED !== 'true') notFound()

  return <WriteupForm />
}
