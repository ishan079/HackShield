import { NextResponse } from 'next/server'

const CTFD_LOGIN_URL = 'https://hackshieldctf.tech/login'

export async function GET(): Promise<NextResponse> {
  return NextResponse.redirect(CTFD_LOGIN_URL, 307)
}
