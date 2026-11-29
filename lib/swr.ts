'use client'

import { useEffect, useRef, useState } from 'react'

interface CacheEntry<T> {
  data: T
  updatedAt: number
}

const swrCache = new Map<string, CacheEntry<unknown>>()

export function getSwrCached<T>(key: string): T | undefined {
  return swrCache.get(key)?.data as T | undefined
}

export function setSwrCached<T>(key: string, data: T): void {
  swrCache.set(key, { data, updatedAt: Date.now() })
}

/**
 * Lightweight stale-while-revalidate hook.
 * Returns cached data immediately if present while revalidating in the background.
 */
export function useStaleWhileRevalidate<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: { staleTimeMs?: number; initialData?: T } = {}
) {
  const { staleTimeMs = 30_000, initialData } = options
  const cached = getSwrCached<T>(key)
  const [data, setData] = useState<T | undefined>(cached ?? initialData)
  const [isRevalidating, setIsRevalidating] = useState<boolean>(false)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  useEffect(() => {
    let active = true
    const entry = swrCache.get(key)
    const isFresh = entry && Date.now() - entry.updatedAt < staleTimeMs

    if (entry && active) {
      setData(entry.data as T)
    }

    if (isFresh) return

    setIsRevalidating(true)
    fetcherRef
      .current()
      .then((fresh) => {
        if (!active) return
        setSwrCached(key, fresh)
        setData(fresh)
      })
      .catch(() => {
        // Keep stale data on background revalidation error
      })
      .finally(() => {
        if (active) setIsRevalidating(false)
      })

    return () => {
      active = false
    }
  }, [key, staleTimeMs])

  return { data, isRevalidating }
}
