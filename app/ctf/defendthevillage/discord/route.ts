import { NextResponse } from 'next/server'

const DISCORD_INVITE_URL = 'https://discord.gg/UuKzmhJ2s'

export async function GET(): Promise<NextResponse> {
  return NextResponse.redirect(DISCORD_INVITE_URL, 307)
}
