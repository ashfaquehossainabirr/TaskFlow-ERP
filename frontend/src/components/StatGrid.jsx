// Row of summary tiles: [{ label, value, color }]
export default function StatGrid({ items, compact = false }) {
  return (
    <div className={`stat-grid${compact ? ' stat-grid-compact' : ''}`}>
      {items.map((item) => (
        <div className="stat-tile" key={item.label}>
          <div className="stat-tile-label">{item.label}</div>
          <div className="stat-tile-value mono" style={item.color ? { color: item.color } : undefined}>
            {item.value}
          </div>
        </div>
      ))}
    </div>
  );
}
