// Lightweight SVG bar chart — no charting dependency.
export default function BarChart({ data = [], height = 200, color = 'var(--primary)', valueFormat = (v) => v, showValues = true }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  const n = data.length || 1
  const barGap = 6
  const chartW = 600
  const barW = (chartW - barGap * (n - 1)) / n

  if (data.length === 0) {
    return <div className="muted chart-empty">No data to display</div>
  }

  return (
    <div className="bar-chart">
      <svg viewBox={`0 0 ${chartW} ${height + 28}`} width="100%" height={height + 28} role="img" aria-label="bar chart">
        {/* gridlines */}
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <line key={g} x1="0" x2={chartW} y1={height * (1 - g)} y2={height * (1 - g)} stroke="var(--border)" strokeWidth="1" />
        ))}
        {data.map((d, i) => {
          const h = max > 0 ? (d.value / max) * height : 0
          const x = i * (barW + barGap)
          const y = height - h
          return (
            <g key={d.label + i}>
              <rect x={x} y={y} width={barW} height={Math.max(0, h)} rx="3" fill={color} opacity={d.value === 0 ? 0.25 : 1}>
                <title>{`${d.label}: ${valueFormat(d.value)}`}</title>
              </rect>
              {showValues && d.value > 0 && (
                <text x={x + barW / 2} y={Math.max(10, y - 4)} textAnchor="middle" className="chart-value">
                  {valueFormat(d.value)}
                </text>
              )}
              <text x={x + barW / 2} y={height + 18} textAnchor="middle" className="chart-label">
                {d.label}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
