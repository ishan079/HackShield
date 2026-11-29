'use client'

import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import { Theme, ThemeContextType } from '@/types'

const ThemeContext = createContext<ThemeContextType>({
  theme: 'dark',
  toggleTheme: () => {},
})

interface GridTransitionState {
  id: number
  fromTheme: Theme
  targetTheme: Theme
  cols: number
  rows: number
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('dark')
  const [mounted, setMounted] = useState(false)
  const [gridTransition, setGridTransition] = useState<GridTransitionState | null>(null)
  const clearTimerRef = useRef<number | null>(null)
  const transitionIdRef = useRef(0)

  useEffect(() => {
    setMounted(true)
    const saved = localStorage.getItem('hackshield-theme') as Theme | null
    if (saved === 'light' || saved === 'dark') {
      setTheme(saved)
      document.documentElement.setAttribute('data-theme', saved)
    } else {
      document.documentElement.setAttribute('data-theme', 'dark')
    }
  }, [])

  useEffect(() => {
    if (mounted) {
      document.documentElement.setAttribute('data-theme', theme)
      localStorage.setItem('hackshield-theme', theme)
    }
  }, [theme, mounted])

  useEffect(() => {
    return () => {
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current)
    }
  }, [])

  const toggleTheme = () => {
    const fromTheme = theme
    const nextTheme: Theme = fromTheme === 'dark' ? 'light' : 'dark'

    if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current)

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    if (typeof window === 'undefined' || prefersReducedMotion) {
      setTheme(nextTheme)
      return
    }

    const tileSize = window.innerWidth < 768 ? 42 : 52
    const cols = Math.max(10, Math.min(32, Math.ceil(window.innerWidth / tileSize)))
    const rows = Math.max(8, Math.min(22, Math.ceil(window.innerHeight / tileSize)))
    transitionIdRef.current += 1

    setGridTransition({
      id: transitionIdRef.current,
      fromTheme,
      targetTheme: nextTheme,
      cols,
      rows,
    })

    // Switch theme immediately underneath so the boxes peel away right from 0ms
    setTheme(nextTheme)

    clearTimerRef.current = window.setTimeout(() => {
      setGridTransition(null)
    }, 560)
  }

  const cells = gridTransition
    ? Array.from({ length: gridTransition.cols * gridTransition.rows }, (_, index) => {
        const row = Math.floor(index / gridTransition.cols)
        const col = index % gridTransition.cols
        const maxDiagonal = gridTransition.rows - 1 + (gridTransition.cols - 1)
        // Dark -> Light: top-left (0,0) to bottom-right
        // Light -> Dark: top-right (0,cols-1) to bottom-left
        const diagonal =
          gridTransition.targetTheme === 'light'
            ? row + col
            : row + (gridTransition.cols - 1 - col)
        const delayMs = maxDiagonal > 0 ? Math.round((diagonal / maxDiagonal) * 280) : 0
        return { index, delayMs }
      })
    : null

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
      {gridTransition && cells ? (
        <div
          key={gridTransition.id}
          aria-hidden="true"
          className="hs-theme-grid-overlay"
          style={{
            gridTemplateColumns: `repeat(${gridTransition.cols}, 1fr)`,
            gridTemplateRows: `repeat(${gridTransition.rows}, 1fr)`,
          }}
        >
          {cells.map((cell) => (
            <div
              key={cell.index}
              className="hs-theme-grid-cell"
              style={{
                animationDelay: `${cell.delayMs}ms`,
                background: gridTransition.fromTheme === 'dark' ? '#0b0f14' : '#f8f9fa',
                boxShadow:
                  gridTransition.fromTheme === 'dark'
                    ? 'inset 0 0 0 1px rgba(255, 140, 90, 0.14)'
                    : 'inset 0 0 0 1px rgba(216, 104, 62, 0.14)',
              }}
            />
          ))}
        </div>
      ) : null}
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeContextType {
  return useContext(ThemeContext)
}

