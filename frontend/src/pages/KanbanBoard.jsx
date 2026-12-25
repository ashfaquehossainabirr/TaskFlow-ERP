import { useEffect, useState } from 'react';
import PageShell from '../components/PageShell';
import TaskFormModal from '../components/TaskFormModal';
import TaskDetailModal from '../components/TaskDetailModal';
import ConfirmModal from '../components/ConfirmModal';
import DeadlineChip from '../components/DeadlineChip';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import { STATUS_LABELS, STATUS_ORDER } from '../utils/deadline';
import { canManageTasks } from '../utils/roles';
import useLoader from '../hooks/useLoader';
import { getErrorMessage } from '../utils/errors';
import { toast } from '../utils/toast';
import Spinner from '../components/Spinner';

const COLUMN_COLORS = {
  todo: 'var(--status-todo)',
  'in-progress': 'var(--status-progress)',
  hold: 'var(--status-hold)',
  delivered: 'var(--status-delivered)',
  cancelled: 'var(--status-cancelled)',
};

export default function KanbanBoard() {
  const { user } = useAuth();
  const isAdmin = canManageTasks(user.role);
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [projectFilter, setProjectFilter] = useState('');
  const [dragTaskId, setDragTaskId] = useState(null);
  const [dragOverStatus, setDragOverStatus] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [detailTaskId, setDetailTaskId] = useState(null);
  const [confirmDeleteTask, setConfirmDeleteTask] = useState(null);
  const { loading, error, reload } = useLoader(
    () => api.get('/tasks', { params: projectFilter ? { project: projectFilter } : {} }),
    (res) => setTasks(res.data),
    [projectFilter]
  );

  useEffect(() => {
    const failed = (err) => toast.error(getErrorMessage(err, 'Could not load the board filters.'));
    api
      .get('/projects')
      .then((res) => setProjects(res.data))
      .catch(failed);
    if (isAdmin) {
      api
        .get('/users', { params: { role: 'employee' } })
        .then((res) => setEmployees(res.data))
        .catch(failed);
    }
  }, [isAdmin]);

  const moveTask = async (task, status) => {
    if (!task || task.status === status) return;
    const setTaskStatus = (value) =>
      setTasks((ts) => ts.map((t) => (t._id === task._id ? { ...t, status: value } : t)));

    setTaskStatus(status);
    try {
      await api.patch(`/tasks/${task._id}/status`, { status });
    } catch (err) {
      setTaskStatus(task.status);
      toast.error(getErrorMessage(err, 'Failed to move the task.'));
    }
  };

  const handleDropOnColumn = (status) => {
    setDragOverStatus(null);
    setDragTaskId(null);
    moveTask(
      tasks.find((t) => t._id === dragTaskId),
      status
    );
  };

  const handleSubmit = async (form, taskId) => {
    if (taskId) {
      await api.put(`/tasks/${taskId}`, form);
    } else {
      await api.post('/tasks', form);
    }
  };
  const performDelete = async () => {
    await api.delete(`/tasks/${confirmDeleteTask._id}`);
    toast.success(`"${confirmDeleteTask.title}" was deleted.`);
    setTasks((ts) => ts.filter((t) => t._id !== confirmDeleteTask._id));
    setConfirmDeleteTask(null);
  };

  const columns = STATUS_ORDER.map((status) => ({
    status,
    label: STATUS_LABELS[status],
    color: COLUMN_COLORS[status],
    tasks: tasks.filter((t) => t.status === status),
  }));

  return (
    <PageShell
      title="Kanban Board"
      subtitle="Drag a card to another column, or use the menu on the card, to change its status."
      actions={
        isAdmin && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingTask(null);
              setShowForm(true);
            }}
          >
            + New task
          </button>
        )
      }
    >
      <div className="toolbar">
        <select
          className="field"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          aria-label="Filter by project"
        >
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
          <button type="button" className="btn btn-sm" onClick={reload}>
            Try again
          </button>
        </div>
      )}

      {loading && tasks.length === 0 ? (
        <div style={{ padding: '48px 0' }}>
          <Spinner label="Loading board…" />
        </div>
      ) : (
        <div className="kanban-scroll">
          {columns.map((col) => (
            <div
              key={col.status}
              className={`kanban-column${dragOverStatus === col.status ? ' kanban-column-hover' : ''}`}
              style={{
                '--col-color': col.color,
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverStatus !== col.status) setDragOverStatus(col.status);
              }}
              onDragLeave={(e) => {
                // Moving over a card inside the column also fires dragleave.
                if (e.currentTarget.contains(e.relatedTarget)) return;
                setDragOverStatus((s) => (s === col.status ? null : s));
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDropOnColumn(col.status);
              }}
            >
              <div className="kanban-column-header">
                <span className="kanban-dot" />
                <span>{col.label}</span>
                <span className="mono kanban-count">{col.tasks.length}</span>
              </div>

              <div className="kanban-cards">
                {col.tasks.length === 0 && <div className="kanban-empty">No tasks</div>}
                {col.tasks.map((task) => (
                  <div
                    key={task._id}
                    draggable
                    onDragStart={(e) => {
                      setDragTaskId(task._id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', task._id); // Firefox needs data to start a drag
                    }}
                    onDragEnd={() => {
                      setDragTaskId(null);
                      setDragOverStatus(null);
                    }}
                    onClick={() => setDetailTaskId(task._id)}
                    className="kanban-card"
                  >
                    <button type="button" className="kanban-card-title">
                      {task.title}
                    </button>
                    <div className="kanban-card-project mono">{task.project?.name || '—'}</div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginTop: 8,
                        gap: 8,
                      }}
                    >
                      <DeadlineChip deadline={task.deadline} status={task.status} />
                      {isAdmin && task.assignedTo?.name && (
                        <span className="kanban-card-assignee">{task.assignedTo.name}</span>
                      )}
                    </div>
                    <div className="kanban-card-actions" onClick={(e) => e.stopPropagation()}>
                      <select
                        className="field field-sm"
                        value={task.status}
                        onChange={(e) => moveTask(task, e.target.value)}
                        aria-label={`Status of ${task.title}`}
                      >
                        {STATUS_ORDER.map((status) => (
                          <option key={status} value={status}>
                            {STATUS_LABELS[status]}
                          </option>
                        ))}
                      </select>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              setEditingTask(task);
                              setShowForm(true);
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => setConfirmDeleteTask(task)}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <style>{`
        .kanban-scroll {
          display: flex;
          gap: 14px;
          overflow-x: auto;
          padding-bottom: 8px;
          scroll-snap-type: x proximity;
        }
        .kanban-column {
          background: var(--bg-panel);
          border: 1px solid var(--border-hairline-soft);
          border-radius: var(--radius-lg);
          flex: 1 0 min(272px, 84vw);
          max-width: 380px;
          scroll-snap-align: start;
          display: flex;
          flex-direction: column;
          max-height: max(420px, calc(100dvh - 230px));
          transition: border-color 0.15s ease, background 0.15s ease;
        }
        .kanban-column-hover {
          border-color: var(--col-color);
          background: var(--bg-panel-raised);
        }
        .kanban-column-header {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 14px 14px 10px;
          font-size: 13px;
          font-weight: 700;
          color: var(--text-primary);
          border-bottom: 1px solid var(--border-hairline-soft);
        }
        .kanban-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: var(--col-color);
          box-shadow: 0 0 8px var(--col-color);
        }
        .kanban-count {
          margin-left: auto;
          font-size: 11.5px;
          color: var(--text-muted);
        }
        .kanban-cards {
          flex: 1;
          overflow-y: auto;
          padding: 10px;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .kanban-empty {
          text-align: center;
          font-size: 12px;
          color: var(--text-muted);
          padding: 20px 8px;
          border: 1px dashed var(--border-hairline);
          border-radius: 8px;
        }
        .kanban-card {
          background: var(--bg-inset);
          border: 1px solid var(--border-hairline);
          border-radius: 10px;
          padding: 12px;
          cursor: grab;
          transition: border-color 0.15s ease, transform 0.15s ease, background 0.15s ease;
        }
        .kanban-card:hover {
          border-color: var(--accent-cyan-dim);
        }
        [data-theme='light'] .kanban-card {
          background: var(--bg-panel);
          border-color: var(--border-hairline);
        }
        [data-theme='light'] .kanban-card:hover {
          border-color: var(--accent-cyan);
        }
        .kanban-card:active {
          cursor: grabbing;
        }
        .kanban-card-title {
          display: block;
          width: 100%;
          padding: 0;
          border: none;
          background: none;
          text-align: left;
          overflow-wrap: anywhere;
          font-size: 13px;
          font-weight: 600;
          color: var(--text-primary);
          line-height: 1.35;
        }
        .kanban-card-project {
          font-size: 11px;
          color: var(--text-muted);
          margin-top: 4px;
        }
        .kanban-card-assignee {
          font-size: 11px;
          color: var(--text-secondary);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          max-width: 100px;
        }
        .kanban-card-actions {
          display: flex;
          gap: 6px;
          margin-top: 10px;
          padding-top: 8px;
          border-top: 1px solid var(--border-hairline-soft);
        }
        .kanban-card-actions select {
          flex: 1;
        }
        .kanban-card-actions .btn-sm {
          min-height: 32px;
          padding: 5px 8px;
        }
        @media (max-width: 640px) {
          .kanban-card-actions .field,
          .kanban-card-actions .btn-sm {
            min-height: 38px;
          }
        }
      `}</style>

      {showForm && (
        <TaskFormModal
          task={editingTask}
          employees={employees}
          projects={projects}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            toast.success(editingTask ? 'Task updated.' : 'Task created.');
            reload();
          }}
          onSubmit={handleSubmit}
        />
      )}

      {detailTaskId && <TaskDetailModal taskId={detailTaskId} onClose={() => setDetailTaskId(null)} />}

      {confirmDeleteTask && (
        <ConfirmModal
          title="Delete task"
          message={`Delete "${confirmDeleteTask.title}"? This cannot be undone.`}
          confirmLabel="Delete task"
          onConfirm={performDelete}
          onClose={() => setConfirmDeleteTask(null)}
        />
      )}
    </PageShell>
  );
}
