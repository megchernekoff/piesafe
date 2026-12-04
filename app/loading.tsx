export default function Loading() {
  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--wheat)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '2.8rem', fontFamily: 'Cormorant Garamond, serif', fontWeight: 300, color: 'var(--ink)', letterSpacing: '-0.01em' }}>
          Pie <span style={{ color: 'var(--ochre)' }}>Safe</span>
        </div>
      </div>
    </div>
  )
}
