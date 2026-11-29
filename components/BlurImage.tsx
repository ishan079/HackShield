'use client'

import React, { useState } from 'react'

interface BlurImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  blurTint?: string
}

/**
 * Progressive image with an instant BlurHash-inspired gradient backdrop
 * that dissolves cleanly once the image finishes decoding.
 */
export default function BlurImage({
  blurTint = 'radial-gradient(circle at 30% 25%, rgba(235, 126, 82, 0.28), rgba(168, 85, 247, 0.18) 55%, rgba(15, 23, 42, 0.35))',
  style,
  onLoad,
  onError,
  alt,
  ...rest
}: BlurImageProps) {
  const [loaded, setLoaded] = useState(false)

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: '-12%',
          background: blurTint,
          filter: 'blur(18px) saturate(135%)',
          opacity: loaded ? 0 : 1,
          transition: 'opacity 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
          pointerEvents: 'none',
        }}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        {...rest}
        alt={alt}
        onLoad={(event) => {
          setLoaded(true)
          onLoad?.(event)
        }}
        onError={(event) => {
          setLoaded(true)
          onError?.(event)
        }}
        style={{
          ...style,
          opacity: loaded ? (style?.opacity ?? 1) : 0,
          transition: 'opacity 0.26s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      />
    </div>
  )
}
