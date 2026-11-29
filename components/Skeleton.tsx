import React from 'react'

export function Skeleton({
  width = '100%',
  height = '16px',
  borderRadius = '10px',
  style,
}: {
  width?: string | number
  height?: string | number
  borderRadius?: string | number
  style?: React.CSSProperties
}) {
  return (
    <div
      aria-hidden="true"
      className="hs-skeleton"
      style={{
        width,
        height,
        borderRadius,
        ...style,
      }}
    />
  )
}

export function PageSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading page content"
      style={{
        maxWidth: 1180,
        margin: '0 auto',
        padding: '120px 24px 80px',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '16px',
          marginBottom: '56px',
        }}
      >
        <Skeleton width={160} height={14} borderRadius="999px" />
        <Skeleton width="min(560px, 90%)" height={48} borderRadius="14px" />
        <Skeleton width="min(420px, 75%)" height={18} />
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '22px',
        }}
      >
        {Array.from({ length: cards }).map((_, idx) => (
          <div
            key={idx}
            className="hs-glass-card"
            style={{
              padding: '28px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <Skeleton width={44} height={44} borderRadius="12px" />
            <Skeleton width="72%" height={24} />
            <Skeleton width="100%" height={14} />
            <Skeleton width="86%" height={14} />
            <Skeleton width="55%" height={14} />
          </div>
        ))}
      </div>
    </div>
  )
}
