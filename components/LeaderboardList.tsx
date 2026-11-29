'use client'

import { motion } from 'framer-motion'
import { Crown } from 'lucide-react'
import { DURATIONS, EASE_OUT } from '@/lib/motion'
import type { PwnCollegeLeaderboardEntry } from '@/server/pwn-college/contracts'

function rankColor(rank: number): string {
  if (rank === 1) return '#fbbf24'
  if (rank === 2) return '#cbd5e1'
  if (rank === 3) return '#fb923c'
  return 'var(--accent)'
}

export default function LeaderboardList({
  entries,
}: {
  entries: readonly PwnCollegeLeaderboardEntry[]
}) {
  return (
    <ol
      aria-label="Mini CTF leaderboard"
      style={{
        listStyle: 'none',
        display: 'grid',
        gap: '10px',
        margin: 0,
        padding: 0,
      }}
    >
      {entries.map((entry, idx) => (
        <motion.li
          key={`${entry.rank}-${entry.username}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: DURATIONS.enter,
            delay: idx * DURATIONS.staggerRow,
            ease: EASE_OUT,
          }}
          style={{
            display: 'grid',
            gridTemplateColumns: '48px minmax(0, 1fr) auto',
            gap: '14px',
            alignItems: 'center',
            padding: '15px 16px',
            borderRadius: '14px',
            border: '1px solid var(--border-subtle)',
            background:
              entry.rank === 1
                ? 'var(--accent-subtle)'
                : 'rgba(255, 255, 255, 0.025)',
          }}
        >
          <div
            aria-label={`Rank ${entry.rank}`}
            className="hs-tabular"
            style={{
              color: rankColor(entry.rank),
              fontWeight: 900,
              fontFamily: 'var(--font-mono)',
              fontSize: '1.05rem',
              display: 'flex',
              justifyContent: 'flex-end',
              paddingRight: '6px',
            }}
          >
            {entry.rank === 1 ? <Crown size={22} aria-hidden="true" /> : `#${entry.rank}`}
          </div>
          <div style={{ minWidth: 0 }}>
            {entry.realName ? (
              <div
                style={{
                  color: 'var(--text-primary)',
                  fontWeight: 800,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {entry.realName}
              </div>
            ) : null}
            <div
              style={{
                color: entry.realName ? 'var(--text-secondary)' : 'var(--text-primary)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.85rem',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              @{entry.username}
            </div>
          </div>
          <div className="hs-tabular" style={{ textAlign: 'right' }}>
            <div
              style={{
                color: 'var(--text-primary)',
                fontWeight: 900,
                fontSize: '1.15rem',
              }}
            >
              {entry.solves}
            </div>
            <div
              style={{
                color: 'var(--text-muted)',
                fontSize: '0.72rem',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
              }}
            >
              solves
            </div>
          </div>
        </motion.li>
      ))}
    </ol>
  )
}
