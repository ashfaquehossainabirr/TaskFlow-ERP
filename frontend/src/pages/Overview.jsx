import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Target, Briefcase, FileText, TrendingUp, TrendingDown, CalendarDays, ArrowRight } from 'lucide-react';
import PageShell from '../components/PageShell';
import StatsCards from '../components/StatsCards';
import DeadlineNotificationBanner from '../components/DeadlineNotificationBanner';
import TaskCompletionDonut from '../components/TaskCompletionDonut';
import PendingTasksList from '../components/PendingTasksList';
import TaskDetailModal from '../components/TaskDetailModal';
import NoticeBoard from '../components/NoticeBoard';
import StatusTasksModal from '../components/StatusTasksModal';
import StatusBadge from '../components/StatusBadge';
import DeadlineChip from '../components/DeadlineChip';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import { canManageTasks } from '../utils/roles';
import { exactMoney, exactBDT } from '../utils/currency';

const PRIORITY_COLOR = {
  low: 'var(--text-muted)',
  medium: 'var(--text-info)',
  high: 'var(--text-warning)',
  urgent: 'var(--text-error)',
};

function greeting() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 14) return 'Good noon';
  if (h >= 14 && h < 17) return 'Good afternoon';
  if (h >= 17 && h < 21) return 'Good evening';
  return 'Good night';
}

export default function Overview() {
  const { user } = useAuth();
  const isManager = canManageTasks(user.role);
  const [stats, setStats] = useState(null);
  const [urgentTasks, setUrgentTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailTaskId, setDetailTaskId] = useState(null);
  const [selectedStatus, setSelectedStatus] = useState(null);
  const [snapshot, setSnapshot] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [statsRes, deadlineRes] = await Promise.all([
        api.get('/tasks/stats'),
        api.get('/tasks/deadlines/upcoming'),
      ]);
      setStats(statsRes.data);
      setUrgentTasks(deadlineRes.data.slice(0, 5));
    } catch {
      /* widgets show their own empty state */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    if (isManager) {
      api
        .get('/dashboard/business-snapshot')
        .then((res) => setSnapshot(res.data))
        .catch(() => setSnapshot(null));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <PageShell
      title={`${greeting()}, ${user.name.split(' ')[0]}`}
      subtitle={isManager ? "Here's how the team's work is tracking today." : "Here's what's on your plate today."}
      actions={
        <span className="dash-date-pill">
          <CalendarDays size={15} />
          {today}
        </span>
      }
    >
      <div className="dash">
        <DeadlineNotificationBanner onTaskClick={(task) => setDetailTaskId(task._id)} />

        {/* Task status */}
        <section className="dash-section">
          <SectionHeader title="Task Status" hint="Tap a card to see its tasks" />
          <StatsCards
            stats={stats}
            loading={loading}
            onCardClick={(key, label) => setSelectedStatus({ key, label })}
          />
        </section>

        {/* Business snapshot */}
        {isManager && snapshot && (
          <section className="dash-section">
            <SectionHeader title="Business Snapshot" hint="This month at a glance" />
            <div className={`snap-grid${snapshot.financeVisible ? ' snap-grid-5' : ''}`}>
              <SnapshotCard icon={Target} color="var(--accent-cyan)" label="Open leads" value={snapshot.openLeadsCount} to="/leads" />
              <SnapshotCard icon={Briefcase} color="var(--status-progress)" label="Active clients" value={snapshot.activeClientsCount} to="/clients" />
              {snapshot.financeVisible && (
                <>
                  <SnapshotCard icon={FileText} color="var(--status-hold)" label="Outstanding invoices" value={exactMoney(snapshot.outstandingInvoices)} to="/invoices" />
                  <SnapshotCard icon={TrendingUp} color="var(--status-delivered)" label="Revenue this month" value={exactMoney(snapshot.revenueThisMonth)} to="/invoices" tint />
                  <SnapshotCard icon={TrendingDown} color="var(--status-cancelled)" label="Expenses this month" value={exactBDT(snapshot.expensesThisMonth)} to="/expenses" tint />
                </>
              )}
            </div>
          </section>
        )}

        {/* Progress */}
        <section className="dash-section">
          <SectionHeader title="Progress" />
          <div className="dash-split">
            <TaskCompletionDonut stats={stats} loading={loading} />
            <PendingTasksList onTaskClick={(task) => setDetailTaskId(task._id)} />
          </div>
        </section>

        {/* Deadlines + notices */}
        <div className="dash-bottom">
          <section className="dash-section">
            <SectionHeader title="Deadline Watch" hint="Due in 3 days or less" to="/deadlines" linkLabel="View all" />
            <div className="dash-panel dl-panel">
              {loading ? (
                <div className="dl-empty">Loading…</div>
              ) : urgentTasks.length === 0 ? (
                <div className="dl-empty">
                  <span className="dl-empty-icon">✓</span>
                  Nothing urgent. All deadlines are more than 3 days away.
                </div>
              ) : (
                <ul className="dl-list">
                  {urgentTasks.map((task) => (
                    <li key={task._id}>
                      <button type="button" className="dl-row" onClick={() => setDetailTaskId(task._id)}>
                        <span
                          className="dl-priority"
                          title={`Priority: ${task.priority}`}
                          style={{ background: PRIORITY_COLOR[task.priority] || 'var(--text-secondary)' }}
                        />
                        <span className="dl-main">
                          <span className="dl-title">{task.title}</span>
                          <span className="dl-meta">
                            {task.project?.name && <span className="mono dl-project">{task.project.name}</span>}
                            {isManager && task.assignedTo?.name && <span className="dl-assignee">{task.assignedTo.name}</span>}
                          </span>
                        </span>
                        <span className="dl-side">
                          <StatusBadge status={task.status} />
                          <DeadlineChip deadline={task.deadline} status={task.status} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="dash-section dash-notices">
            <NoticeBoard />
          </section>
        </div>
      </div>

      {detailTaskId && <TaskDetailModal taskId={detailTaskId} onClose={() => setDetailTaskId(null)} />}
      {selectedStatus && (
        <StatusTasksModal
          status={selectedStatus.key}
          statusLabel={selectedStatus.label}
          onClose={() => setSelectedStatus(null)}
        />
      )}

      <style>{dashCss}</style>
    </PageShell>
  );
}

function SectionHeader({ title, hint, to, linkLabel }) {
  return (
    <div className="dash-section-head">
      <div className="dash-section-titles">
        <h2 className="dash-section-title">{title}</h2>
        {hint && <span className="dash-section-hint">{hint}</span>}
      </div>
      {to && (
        <Link to={to} className="dash-section-link">
          {linkLabel} <ArrowRight size={14} />
        </Link>
      )}
    </div>
  );
}

function SnapshotCard({ icon: Icon, color, label, value, to, tint }) {
  return (
    <Link to={to} className="snap-card" style={{ '--snap': color }}>
      <span className="snap-icon">
        <Icon size={17} strokeWidth={2.2} />
      </span>
      <span className="snap-text">
        <span className="snap-label">{label}</span>
        <span className="mono snap-value" style={tint ? { color } : undefined}>
          {value}
        </span>
      </span>
    </Link>
  );
}

const dashCss = `
  .dash { display: flex; flex-direction: column; gap: 32px; }
  .dash > .deadline-notif-banner { margin-bottom: 0 !important; }

  .dash-date-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    border-radius: 999px;
    background: var(--bg-panel);
    border: 1px solid var(--border-hairline-soft);
    color: var(--text-secondary);
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
  }

  /* Section header */
  .dash-section { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
  .dash-section-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; }
  .dash-section-titles { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; min-width: 0; }
  .dash-section-title {
    position: relative;
    margin: 0;
    padding-left: 12px;
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
    color: var(--text-primary);
  }
  .dash-section-title::before {
    content: '';
    position: absolute;
    left: 0;
    top: 3px;
    bottom: 3px;
    width: 3px;
    border-radius: 3px;
    background: linear-gradient(180deg, var(--accent-cyan), var(--status-progress));
  }
  .dash-section-hint { font-size: 12.5px; color: var(--text-muted); }
  .dash-section-link {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 13px;
    font-weight: 600;
    color: var(--accent-cyan);
    white-space: nowrap;
    text-decoration: none;
  }
  .dash-section-link:hover { gap: 7px; }

  /* Shared panel */
  .dash-panel {
    background: var(--bg-panel);
    border: 1px solid var(--border-hairline-soft);
    border-radius: var(--radius-lg);
    padding: 22px;
    display: flex;
    flex-direction: column;
    gap: 18px;
    min-width: 0;
  }
  .dash-panel-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .dash-panel-title {
    font-size: 12px;
    font-weight: 700;
    color: var(--text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  /* Business snapshot */
  .snap-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  .snap-grid-5 { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .snap-card {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 16px;
    min-width: 0;
    background: var(--bg-panel);
    border: 1px solid var(--border-hairline-soft);
    border-radius: var(--radius-lg);
    text-decoration: none;
    color: inherit;
    transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
  }
  .snap-card:hover {
    transform: translateY(-2px);
    border-color: color-mix(in srgb, var(--snap) 50%, transparent);
    box-shadow: var(--shadow-card-hover);
  }
  .snap-icon {
    width: 40px;
    height: 40px;
    border-radius: 12px;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: color-mix(in srgb, var(--snap) 15%, transparent);
    color: var(--snap);
  }
  .snap-text { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
  .snap-label {
    font-size: 11px;
    font-weight: 700;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .snap-value {
    font-size: 20px;
    font-weight: 700;
    color: var(--text-primary);
    line-height: 1.1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* Progress row */
  .dash-split {
    display: grid;
    grid-template-columns: minmax(280px, 360px) minmax(0, 1fr);
    gap: 20px;
    align-items: stretch;
  }
  .dash-split > * { min-height: 360px; }

  /* Deadlines + notices */
  .dash-bottom {
    display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
    gap: 20px;
    align-items: start;
  }
  .dash-notices > div { margin-bottom: 0 !important; }
  .dl-panel { padding: 8px; gap: 0; }
  .dl-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
  .dl-list li + li { border-top: 1px solid var(--border-hairline-soft); }
  .dl-row {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px;
    border: none;
    border-radius: 10px;
    background: transparent;
    color: inherit;
    font-family: inherit;
    text-align: left;
    cursor: pointer;
    transition: background 0.15s ease;
  }
  .dl-row:hover { background: var(--bg-panel-raised); }
  .dl-row:hover .dl-title { color: var(--accent-cyan); }
  .dl-priority { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
  .dl-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
  .dl-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    transition: color 0.15s ease;
  }
  .dl-meta { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 12px; color: var(--text-muted); }
  .dl-project {
    padding: 1px 7px;
    border-radius: 5px;
    border: 1px solid var(--border-hairline);
    color: var(--text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 180px;
  }
  .dl-assignee { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dl-side { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
  .dl-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 40px 20px;
    text-align: center;
    color: var(--text-muted);
    font-size: 13.5px;
  }
  .dl-empty-icon {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: color-mix(in srgb, var(--status-delivered) 15%, transparent);
    color: var(--status-delivered);
    font-weight: 700;
  }

  /* Large laptop */
  @media (max-width: 1440px) {
    .snap-grid-5 { grid-template-columns: repeat(6, minmax(0, 1fr)); }
    .snap-grid-5 .snap-card { grid-column: span 2; }
    .snap-grid-5 .snap-card:nth-child(4),
    .snap-grid-5 .snap-card:nth-child(5) { grid-column: span 3; }
  }
  /* Laptop */
  @media (max-width: 1280px) {
    .dash { gap: 28px; }
    .dash-bottom { grid-template-columns: minmax(0, 1fr); }
    .dash-split { grid-template-columns: minmax(260px, 320px) minmax(0, 1fr); gap: 16px; }
  }
  /* Tablet */
  @media (max-width: 900px) {
    .dash { gap: 24px; }
    .dash-split { grid-template-columns: minmax(0, 1fr); }
    .dash-split > * { min-height: 0; }
    .dash-panel { padding: 18px; }
  }
  @media (max-width: 640px) {
    .dl-row { flex-wrap: wrap; padding: 12px; }
    .dl-side { width: 100%; padding-left: 20px; justify-content: space-between; }
  }
  /* Mobile */
  @media (max-width: 560px) {
    .dash { gap: 22px; }
    .dash-section { gap: 12px; }
    .snap-grid,
    .snap-grid-5 { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .snap-grid-5 .snap-card,
    .snap-grid-5 .snap-card:nth-child(4) { grid-column: span 1; }
    .snap-grid-5 .snap-card:nth-child(5) { grid-column: span 2; }
    .snap-card { flex-direction: column; align-items: flex-start; padding: 14px; gap: 10px; }
    .snap-icon { width: 32px; height: 32px; border-radius: 9px; }
    .snap-value { font-size: 17px; }
    .dash-section-hint { display: none; }
    .dash-panel { padding: 16px; }
    .dash-date-pill { font-size: 12px; padding: 6px 12px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .snap-card { transition: none; }
    .snap-card:hover { transform: none; }
  }
`;
