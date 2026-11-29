import Link from 'next/link'
import { ArrowLeft, Trophy } from 'lucide-react'
import LeaderboardList from '@/components/LeaderboardList'
import type { PwnCollegeLeaderboardEntry } from '@/server/pwn-college/contracts'
import { FROZEN_MINI_CTF_LEADERBOARD } from '@/server/pwn-college/frozen-mini-ctf-leaderboard'

export default async function LeaderboardPage() {
  const entries: readonly PwnCollegeLeaderboardEntry[] = FROZEN_MINI_CTF_LEADERBOARD

  return (
    <main id="main-content" style={{ minHeight: '100vh', padding: '150px 24px 90px' }}>
      <section style={{ width: 'min(920px, 100%)', margin: '0 auto' }}>
        <Link
          href="/ctf?type=mini"
          transitionTypes={['nav-back']}
          className="hs-hit-slop"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            color: 'var(--text-secondary)',
            fontWeight: 700,
            fontSize: '0.88rem',
            marginBottom: '30px',
            textDecoration: 'none',
          }}
        >
          <ArrowLeft size={16} aria-hidden="true" /> Back to Mini CTF
        </Link>

        <div className="hs-glass-card" style={{ padding: 'clamp(24px, 5vw, 46px)' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: '18px',
              marginBottom: '30px',
            }}
          >
            <div>
              <p
                style={{
                  color: 'var(--accent)',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 800,
                  fontSize: '0.78rem',
                  letterSpacing: '0.75px',
                  textTransform: 'uppercase',
                  marginBottom: '8px',
                }}
              >
                HackShield Mini CTF
              </p>
              <h1
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(2rem, 6vw, 3.5rem)',
                  fontWeight: 800,
                  lineHeight: 1.04,
                  letterSpacing: '-0.035em',
                  margin: 0,
                }}
              >
                Leaderboard
              </h1>
              <p
                style={{
                  marginTop: '14px',
                  maxWidth: '590px',
                  fontWeight: 400,
                  color: 'var(--text-secondary)',
                }}
              >
                Top 10 participants.
              </p>
            </div>
            <div
              style={{
                width: '48px',
                height: '48px',
                display: 'grid',
                placeItems: 'center',
                borderRadius: '14px',
                background: 'var(--accent-dim)',
                border: '1px solid var(--accent-glow)',
                color: 'var(--accent)',
                flexShrink: 0,
              }}
            >
              <Trophy size={24} aria-hidden="true" />
            </div>
          </div>

          {entries.length === 0 ? (
            <div
              style={{
                padding: '32px 24px',
                borderRadius: '16px',
                background: 'var(--accent-subtle)',
                border: '1px solid var(--accent-dim)',
                textAlign: 'center',
              }}
            >
              <Trophy
                size={26}
                aria-hidden="true"
                style={{ color: 'var(--accent)', marginBottom: '10px' }}
              />
              <p
                style={{
                  color: 'var(--text-primary)',
                  fontWeight: 700,
                  margin: '0 0 14px',
                }}
              >
                No leaderboard results yet.
              </p>
              <Link
                href="/ctf?type=mini"
                transitionTypes={['nav-forward']}
                className="hs-pressable"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '10px 20px',
                  borderRadius: '9999px',
                  background: 'var(--accent)',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  textDecoration: 'none',
                }}
              >
                Explore Mini CTF Challenges →
              </Link>
            </div>
          ) : (
            <LeaderboardList entries={entries} />
          )}
        </div>
      </section>
    </main>
  )
}
