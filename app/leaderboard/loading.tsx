import { Skeleton } from '@/components/Skeleton'

export default function LeaderboardLoading() {
  return (
    <main style={{ minHeight: '100vh', padding: '150px 24px 90px' }}>
      <section style={{ width: 'min(920px, 100%)', margin: '0 auto' }}>
        <Skeleton width={130} height={18} style={{ marginBottom: '30px' }} />
        <div className="hs-glass-card" style={{ padding: 'clamp(24px, 5vw, 46px)' }}>
          <Skeleton width={150} height={14} style={{ marginBottom: '12px' }} />
          <Skeleton width={260} height={44} style={{ marginBottom: '30px' }} />
          <div style={{ display: 'grid', gap: '10px' }}>
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} width="100%" height={66} borderRadius="14px" />
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}
