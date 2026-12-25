import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageShell from '../components/PageShell';
import Modal from '../components/Modal';
import TaskDetailModal from '../components/TaskDetailModal';
import Spinner from '../components/Spinner';
import api from '../api/axios';
import useLoader from '../hooks/useLoader';
import { parseDay } from '../utils/date';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STATUS_COLORS = {
  todo: 'var(--status-todo)',
  'in-progress': 'var(--status-progress)',
  hold: 'var(--status-hold)',
  delivered: 'var(--status-delivered)',
  cancelled: 'var(--status-cancelled)',
};

function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date, n) {
  return new Date(date.getFullYear(), date.getMonth() + n, 1);
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function buildCalendarDays(monthDate) {
  const first = startOfMonth(monthDate);
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - first.getDay());
  const days = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    days.push(d);
  }
  return days;
}

export default function CalendarView() {
  const navigate = useNavigate();
  const today = useMemo(() => new Date(), []);
  const [month, setMonth] = useState(startOfMonth(today));
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [detailTaskId, setDetailTaskId] = useState(null);
  const [dayModal, setDayModal] = useState(null);

  const { loading, error, reload } = useLoader(
    () => Promise.all([api.get('/tasks'), api.get('/projects')]),
    ([tasksRes, projectsRes]) => {
      setTasks(tasksRes.data);
      setProjects(projectsRes.data);
    },
    []
  );

  const milestoneEvents = useMemo(() => {
    const events = [];
    projects.forEach((p) => {
      (p.milestones || []).forEach((m) => {
        if (!m.dueDate) return;
        events.push({
          type: 'milestone',
          date: parseDay(m.dueDate),
          title: m.title,
          projectId: p._id,
          projectName: p.name,
          status: m.status,
        });
      });
    });
    return events;
  }, [projects]);

  const taskEvents = useMemo(
    () =>
      tasks
        .filter((t) => t.deadline)
        .map((t) => ({
          type: 'task',
          date: parseDay(t.deadline),
          title: t.title,
          id: t._id,
          status: t.status,
        })),
    [tasks]
  );

  const days = useMemo(() => buildCalendarDays(month), [month]);

  const eventsForDay = (day) => [
    ...taskEvents.filter((e) => sameDay(e.date, day)),
    ...milestoneEvents.filter((e) => sameDay(e.date, day)),
  ];

  return (
    <PageShell title="Calendar" subtitle="Task deadlines and project milestones, by day.">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          marginBottom: 18,
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            display: 'flex',
            gap: 6,
          }}
        >
          <button
            type="button"
            className="btn"
            onClick={() => setMonth((m) => addMonths(m, -1))}
            aria-label="Previous month"
          >
            ←
          </button>
          <button type="button" className="btn" onClick={() => setMonth(startOfMonth(today))}>
            Today
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setMonth((m) => addMonths(m, 1))}
            aria-label="Next month"
          >
            →
          </button>
        </div>
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 16,
            fontWeight: 700,
          }}
        >
          {month.toLocaleDateString(undefined, {
            month: 'long',
            year: 'numeric',
          })}
        </span>
        <div
          style={{
            display: 'flex',
            gap: 14,
            marginLeft: 'auto',
            fontSize: 11.5,
            color: 'var(--text-muted)',
          }}
        >
          <span
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: 2,
                background: 'var(--status-progress)',
              }}
            />
            Task deadline
          </span>
          <span
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: 'var(--accent-cyan)',
              }}
            />
            Milestone
          </span>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
          <button type="button" className="btn btn-sm" onClick={reload}>
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <div style={{ padding: '48px 0' }}>
          <Spinner label="Loading calendar…" />
        </div>
      ) : (
        <div className="cal-grid">
          {WEEKDAYS.map((w) => (
            <div key={w} className="cal-weekday">
              {w}
            </div>
          ))}
          {days.map((day, i) => {
            const inMonth = day.getMonth() === month.getMonth();
            const isToday = sameDay(day, today);
            const events = eventsForDay(day);
            const visible = events.slice(0, 3);
            const overflow = events.length - visible.length;
            return (
              <div
                key={i}
                className={`cal-day${inMonth ? '' : ' cal-day-outside'}${isToday ? ' cal-day-today' : ''}`}
              >
                <div className="cal-day-number">{day.getDate()}</div>
                <div className="cal-day-events">
                  {visible.map((e, idx) =>
                    e.type === 'task' ? (
                      <button
                        key={`t-${e.id}`}
                        className="cal-event cal-event-task"
                        style={{
                          '--evt-color': STATUS_COLORS[e.status],
                        }}
                        onClick={() => setDetailTaskId(e.id)}
                        title={e.title}
                      >
                        {e.title}
                      </button>
                    ) : (
                      <button
                        key={`m-${e.projectId}-${idx}`}
                        className="cal-event cal-event-milestone"
                        onClick={() => navigate(`/projects/${e.projectId}`)}
                        title={`${e.title} (${e.projectName})`}
                      >
                        🏁 {e.title}
                      </button>
                    )
                  )}
                  {overflow > 0 && (
                    <button
                      className="cal-more"
                      onClick={() =>
                        setDayModal({
                          day,
                          events,
                        })
                      }
                    >
                      +{overflow} more
                    </button>
                  )}
                </div>
                {events.length > 0 && (
                  <button
                    className="cal-day-summary"
                    onClick={() =>
                      setDayModal({
                        day,
                        events,
                      })
                    }
                    aria-label={`${events.length} event${events.length === 1 ? '' : 's'} on ${day.getDate()}`}
                  >
                    <span className="cal-day-summary-dot" />
                    {events.length}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <style>{`
        .cal-grid {
          display: grid;
          grid-template-columns: repeat(7, minmax(0, 1fr));
          gap: 1px;
          background: var(--border-hairline-soft);
          border: 1px solid var(--border-hairline-soft);
          border-radius: var(--radius-lg);
          overflow: hidden;
        }
        .cal-weekday {
          background: var(--bg-panel);
          padding: 10px 8px;
          font-size: 11px;
          font-weight: 700;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.04em;
          text-align: center;
        }
        .cal-day {
          background: var(--bg-panel);
          min-height: 96px;
          padding: 8px;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .cal-day-outside {
          background: var(--bg-inset);
        }
        .cal-day-outside .cal-day-number {
          color: var(--text-muted);
        }
        .cal-day-today .cal-day-number {
          background: var(--accent-cyan);
          color: var(--text-on-accent);
          border-radius: 6px;
          width: 22px;
          height: 22px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .cal-day-number {
          font-size: 12px;
          font-weight: 600;
          color: var(--text-secondary);
        }
        .cal-day-events {
          display: flex;
          flex-direction: column;
          gap: 3px;
        }
        .cal-event {
          text-align: left;
          background: var(--bg-inset);
          border: none;
          border-left: 3px solid var(--evt-color, var(--accent-cyan));
          border-radius: 4px;
          padding: 3px 6px;
          font-size: 11.5px;
          color: var(--text-primary);
          cursor: pointer;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .cal-event-milestone {
          border-left-color: var(--accent-cyan);
        }
        .cal-more {
          background: transparent;
          border: none;
          color: var(--text-muted);
          font-size: 11.5px;
          text-align: left;
          cursor: pointer;
          padding: 2px 6px;
        }
        .cal-day-summary {
          display: none;
        }
        @media (max-width: 720px) {
          .cal-grid { grid-template-columns: repeat(7, minmax(0, 1fr)); }
          .cal-day { min-height: 56px; padding: 4px 2px; gap: 3px; }
          .cal-day-events { display: none; }
          .cal-weekday { padding: 8px 2px; font-size: 11px; }
          .cal-day-summary {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 3px;
            background: transparent;
            border: none;
            color: var(--text-secondary);
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
            min-height: 28px;
            padding: 0;
            font-family: var(--font-mono);
          }
          .cal-day-summary-dot {
            width: 5px;
            height: 5px;
            border-radius: 50%;
            background: var(--accent-cyan);
            flex-shrink: 0;
          }
        }
        @media (max-width: 420px) {
          .cal-day { min-height: 46px; }
          .cal-day-number { font-size: 11px; }
        }
      `}</style>

      {dayModal && (
        <Modal
          title={dayModal.day.toLocaleDateString(undefined, {
            weekday: 'long',
            month: 'short',
            day: 'numeric',
          })}
          onClose={() => setDayModal(null)}
          width={380}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            {dayModal.events.map((e, idx) =>
              e.type === 'task' ? (
                <button
                  key={`t-${e.id}`}
                  className="cal-event cal-event-task"
                  style={{
                    '--evt-color': STATUS_COLORS[e.status],
                    padding: '8px 10px',
                    fontSize: 12.5,
                  }}
                  onClick={() => {
                    setDayModal(null);
                    setDetailTaskId(e.id);
                  }}
                >
                  {e.title}
                </button>
              ) : (
                <button
                  key={`m-${idx}`}
                  className="cal-event cal-event-milestone"
                  style={{
                    padding: '8px 10px',
                    fontSize: 12.5,
                  }}
                  onClick={() => {
                    setDayModal(null);
                    navigate(`/projects/${e.projectId}`);
                  }}
                >
                  🏁 {e.title}
                </button>
              )
            )}
          </div>
        </Modal>
      )}

      {detailTaskId && <TaskDetailModal taskId={detailTaskId} onClose={() => setDetailTaskId(null)} />}
    </PageShell>
  );
}
