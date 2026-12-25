import DonutChart from './DonutChart';
import Spinner from './Spinner';
import { formatCount, exactCount } from '../utils/formatCount';

export default function TaskCompletionDonut({ stats, loading }) {
  const total = stats?.total ?? 0;
  const completed = stats?.delivered ?? 0;
  const cancelled = stats?.cancelled ?? 0;
  const pending = Math.max(0, total - completed - cancelled);
  const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

  const segments = [
    { label: 'Pending', value: pending, color: 'var(--status-progress)' },
    { label: 'Completed', value: completed, color: 'var(--status-delivered)' },
    ...(cancelled > 0 ? [{ label: 'Cancelled', value: cancelled, color: 'var(--status-cancelled)' }] : []),
  ];

  return (
    <div className="dash-panel tcd">
      <div className="dash-panel-head">
        <span className="dash-panel-title">Task Completion</span>
        <span className="mono tcd-total" title={loading ? undefined : exactCount(total)}>
          {loading ? '—' : `${formatCount(total)} total`}
        </span>
      </div>

      <div className="tcd-body">
        <div className="tcd-chart">
          {loading ? (
            <div className="tcd-spinner">
              <Spinner />
            </div>
          ) : (
            <DonutChart
              segments={segments}
              size={168}
              thickness={20}
              centerLabel={`${rate}%`}
              centerSubLabel="completed"
            />
          )}
        </div>

        <div className="tcd-legend">
          {segments.map((s) => {
            const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
            return (
              <div className="tcd-row" key={s.label}>
                <div className="tcd-row-top">
                  <span className="tcd-dot" style={{ background: s.color }} />
                  <span className="tcd-row-label">{s.label}</span>
                  <span className="mono tcd-row-value" title={exactCount(s.value)}>
                    {loading ? '—' : formatCount(s.value)}
                  </span>
                </div>
                <span className="tcd-track">
                  <span className="tcd-fill" style={{ width: loading ? 0 : `${pct}%`, background: s.color }} />
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <style>{`
        .tcd-total { font-size: 12px; color: var(--text-muted); }
        .tcd-body {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 22px;
        }
        .tcd-chart { display: flex; justify-content: center; }
        .tcd-spinner { width: 168px; height: 168px; display: flex; align-items: center; justify-content: center; }
        .tcd-legend { width: 100%; display: flex; flex-direction: column; gap: 12px; }
        .tcd-row { display: flex; flex-direction: column; gap: 7px; }
        .tcd-row-top { display: flex; align-items: center; gap: 8px; }
        .tcd-dot { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
        .tcd-row-label { font-size: 13px; color: var(--text-secondary); flex: 1; }
        .tcd-row-value { font-size: 13px; font-weight: 700; color: var(--text-primary); }
        .tcd-track { display: block; height: 6px; border-radius: 99px; background: var(--bg-inset); overflow: hidden; }
        .tcd-fill { display: block; height: 100%; border-radius: 99px; transition: width 0.6s cubic-bezier(0.2, 0.7, 0.3, 1); }

        /* Tablet: when stacked full-width, put chart and legend side by side */
        @media (max-width: 900px) and (min-width: 481px) {
          .tcd-body { flex-direction: row; gap: 32px; }
          .tcd-legend { max-width: 320px; }
        }
      `}</style>
    </div>
  );
}
