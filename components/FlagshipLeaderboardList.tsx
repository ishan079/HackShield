'use client'

import { motion } from 'framer-motion'
import { Crown } from 'lucide-react'
import { DURATIONS, EASE_OUT } from '@/lib/motion'
import type { FlagshipLeaderboardEntry } from '@/server/ctfd/leaderboard'

interface OreTier {
  label: string
  color: string
  bg: string
  border: string
}

function getOreTier(rank: number, score: number): OreTier {
  if (rank === 1) {
    return {
      label: 'Netherite',
      color: '#c084fc',
      bg: 'rgba(192, 132, 252, 0.15)',
      border: 'rgba(192, 132, 252, 0.42)',
    }
  }
  if (rank === 2) {
    return {
      label: 'Diamond',
      color: '#38bdf8',
      bg: 'rgba(56, 189, 248, 0.14)',
      border: 'rgba(56, 189, 248, 0.38)',
    }
  }
  if (rank === 3) {
    return {
      label: 'Gold',
      color: '#fbbf24',
      bg: 'rgba(251, 191, 36, 0.14)',
      border: 'rgba(251, 191, 36, 0.38)',
    }
  }
  if (score > 0) {
    return {
      label: 'Iron',
      color: '#cbd5e1',
      bg: 'rgba(203, 213, 225, 0.12)',
      border: 'rgba(203, 213, 225, 0.3)',
    }
  }
  return {
    label: 'Stone',
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.1)',
    border: 'rgba(148, 163, 184, 0.24)',
  }
}

function rankColor(rank: number): string {
  if (rank === 1) return '#fbbf24'
  if (rank === 2) return '#cbd5e1'
  if (rank === 3) return '#fb923c'
  return 'var(--accent)'
}

export default function FlagshipLeaderboardList({
  entries,
}: {
  entries: readonly FlagshipLeaderboardEntry[]
}) {
  const topScore = entries.reduce((max, entry) => Math.max(max, entry.score), 0)

  return (
    <ol
      aria-label="Defend The Village team leaderboard"
      style={{
        listStyle: 'none',
        display: 'grid',
        gap: '10px',
        margin: 0,
        padding: 0,
      }}
    >
      {entries.map((entry, idx) => {
        const tier = getOreTier(entry.rank, entry.score)
        const xpPercent = topScore > 0 ? Math.max(0, Math.min(100, Math.round((entry.score / topScore) * 100))) : 0

        return (
          <motion.li
            key={entry.teamId}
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
                entry.rank === 1 && entry.score > 0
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
              {entry.rank === 1 && entry.score > 0 ? (
                <Crown size={22} aria-hidden="true" />
              ) : (
                `#${entry.rank}`
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <div
                  style={{
                    color: 'var(--text-primary)',
                    fontWeight: 800,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    maxWidth: '100%',
                  }}
                >
                  {entry.teamName}
                  {entry.memberNames.length > 0 ? (
                    <span
                      style={{
                        color: 'var(--text-secondary)',
                        fontWeight: 500,
                        marginLeft: '8px',
                      }}
                    >
                      ({entry.memberNames.join(', ')})
                    </span>
                  ) : null}
                </div>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: tier.color,
                    background: tier.bg,
                    border: `1px solid ${tier.border}`,
                  }}
                >
                  {tier.label}
                </span>
              </div>
              <div
                aria-hidden="true"
                style={{
                  marginTop: '8px',
                  height: '5px',
                  width: '100%',
                  borderRadius: '3px',
                  background: 'rgba(15, 23, 42, 0.45)',
                  border: '1px solid rgba(148, 163, 184, 0.16)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${xpPercent}%`,
                    background: 'linear-gradient(90deg, #22c55e 0%, #84cc16 100%)',
                    boxShadow: xpPercent > 0 ? '0 0 8px rgba(132, 204, 22, 0.45)' : 'none',
                    transition: 'width 0.35s ease',
                  }}
                />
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
                {entry.score}
              </div>
              <div
                style={{
                  color: 'var(--text-muted)',
                  fontSize: '0.72rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                }}
              >
                pts
              </div>
            </div>
          </motion.li>
        )
      })}
    </ol>
  )
}
