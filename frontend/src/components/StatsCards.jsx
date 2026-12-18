import { ListTodo, Loader2, PauseCircle, CheckCircle2, XCircle } from 'lucide-react';
import { formatCount, exactCount } from '../utils/formatCount';

const CARDS = [
  { key: 'todo', label: 'To Do', color: 'var(--status-todo)', icon: ListTodo },
  { key: 'in-progress', label: 'In Progress', color: 'var(--status-progress)', icon: Loader2 },
  { key: 'hold', label: 'On Hold', color: 'var(--status-hold)', icon: PauseCircle },
  { key: 'delivered', label: 'Delivered', color: 'var(--status-delivered)', icon: CheckCircle2 },
  { key: 'cancelled', label: 'Cancelled', color: 'var(--status-cancelled)', icon: XCircle },
];

export default function StatsCards({ stats, loading, onCardClick }) {
  const total = stats?.total ?? 0;

  return (
    <div className="stat-cards-grid">
      {CARDS.map((c) => {
        const Icon = c.icon;
        const value = stats?.[c.key] ?? 0;
        const share = total > 0 ? Math.round((value / total) * 100) : 0;
        return (
          <button
            type="button"
            key={c.key}
            className="stat-card"
            onClick={() => onCardClick && onCardClick(c.key, c.label)}
            style={{ '--glow': c.color, cursor: onCardClick ? 'pointer' : 'default' }}
          >
            <div className="stat-card-head">
              <span className="stat-card-icon-chip">
                <Icon size={17} strokeWidth={2.25} />
              </span>
              <span className="stat-card-label">{c.label}</span>
            </div>
            <div className="stat-card-body">
              <span className="mono stat-card-value" title={loading ? undefined : exactCount(value)}>
                {loading ? '—' : formatCount(value)}
              </span>
              <span className="mono stat-card-share">{loading ? '' : `${share}%`}</span>
            </div>
            <span className="stat-card-track" aria-hidden="true">
              <span className="stat-card-fill" style={{ width: loading ? 0 : `${share}%` }} />
            </span>
          </button>
        );
      })}

      <style>{`
        .stat-cards-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 16px;
        }
        .stat-card {
          position: relative;
          display: flex;
          flex-direction: column;
          gap: 14px;
          padding: 18px;
          text-align: left;
          font-family: inherit;
          color: inherit;
          background: var(--bg-panel);
          border: 1px solid var(--border-hairline-soft);
          border-radius: var(--radius-lg);
          overflow: hidden;
          transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
        }
        .stat-card::before {
          content: '';
          position: absolute;
          inset: 0 0 auto 0;
          height: 3px;
          background: var(--glow);
          opacity: 0.85;
        }
        .stat-card:hover {
          transform: translateY(-3px);
          border-color: color-mix(in srgb, var(--glow) 55%, transparent);
          box-shadow: 0 14px 28px -16px var(--glow);
        }
        .stat-card:focus-visible {
          outline: none;
          box-shadow: 0 0 0 2px var(--glow);
        }
        .stat-card:hover .stat-card-icon-chip {
          background: var(--glow);
          color: var(--text-on-accent);
        }
        .stat-card-head {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .stat-card-icon-chip {
          width: 34px;
          height: 34px;
          border-radius: 10px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          background: color-mix(in srgb, var(--glow) 16%, transparent);
          color: var(--glow);
          transition: background 0.18s ease, color 0.18s ease;
        }
        .stat-card-label {
          font-size: 12px;
          font-weight: 700;
          color: var(--text-secondary);
          text-transform: uppercase;
          letter-spacing: 0.05em;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .stat-card-body {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 8px;
        }
        .stat-card-value {
          font-size: 30px;
          font-weight: 700;
          line-height: 1;
          color: var(--text-primary);
        }
        .stat-card-share {
          font-size: 12px;
          font-weight: 600;
          color: var(--text-muted);
        }
        .stat-card-track {
          display: block;
          height: 5px;
          border-radius: 99px;
          background: var(--bg-inset);
          overflow: hidden;
        }
        .stat-card-fill {
          display: block;
          height: 100%;
          border-radius: 99px;
          background: var(--glow);
          transition: width 0.6s cubic-bezier(0.2, 0.7, 0.3, 1);
        }

        /* Laptop */
        @media (max-width: 1280px) {
          .stat-cards-grid { gap: 12px; }
          .stat-card { padding: 16px; gap: 12px; }
          .stat-card-icon-chip { width: 30px; height: 30px; }
          .stat-card-value { font-size: 26px; }
          .stat-card-label { font-size: 11px; }
        }
        /* Small laptop / tablet: 3 + 2 */
        @media (max-width: 1100px) {
          .stat-cards-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); }
          .stat-card { grid-column: span 2; }
          .stat-card:nth-child(4),
          .stat-card:nth-child(5) { grid-column: span 3; }
        }
        /* Mobile: 2 + 2 + 1 */
        @media (max-width: 560px) {
          .stat-cards-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
          .stat-card,
          .stat-card:nth-child(4) { grid-column: span 1; }
          .stat-card:nth-child(5) { grid-column: span 2; }
          .stat-card { padding: 14px; gap: 10px; }
          .stat-card-icon-chip { width: 28px; height: 28px; border-radius: 8px; }
          .stat-card-value { font-size: 22px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .stat-card, .stat-card-fill { transition: none; }
          .stat-card:hover { transform: none; }
        }
      `}</style>
    </div>
  );
}
