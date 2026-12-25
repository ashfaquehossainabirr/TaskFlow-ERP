import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import PageShell from '../components/PageShell';
import TaskTable from '../components/TaskTable';
import TaskDetailModal from '../components/TaskDetailModal';
import MilestoneFormModal from '../components/MilestoneFormModal';
import ConfirmModal from '../components/ConfirmModal';
import ProgressBar from '../components/ProgressBar';
import { ProjectStatusBadge, MilestoneStatusBadge } from '../components/ProjectStatusBadge';
import { useAuth } from '../context/AuthContext';
import Spinner from '../components/Spinner';
import api from '../api/axios';
import useLoader from '../hooks/useLoader';
import { formatDay } from '../utils/date';
import { getErrorMessage } from '../utils/errors';
import { toast } from '../utils/toast';

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [detailTaskId, setDetailTaskId] = useState(null);
  const [showMilestoneForm, setShowMilestoneForm] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState(null);
  const [confirmDeleteMilestone, setConfirmDeleteMilestone] = useState(null);
  const [confirmDeleteProject, setConfirmDeleteProject] = useState(false);

  const { loading, error, reload } = useLoader(
    () => Promise.all([api.get(`/projects/${id}`), api.get('/tasks', { params: { project: id } })]),
    ([projectRes, tasksRes]) => {
      setProject(projectRes.data);
      setTasks(tasksRes.data);
    },
    [id]
  );

  const handleStatusChange = async (task, status) => {
    const setTaskStatus = (value) =>
      setTasks((ts) => ts.map((t) => (t._id === task._id ? { ...t, status: value } : t)));

    setTaskStatus(status);
    try {
      await api.patch(`/tasks/${task._id}/status`, { status });
    } catch (err) {
      setTaskStatus(task.status);
      toast.error(getErrorMessage(err, 'Failed to update the status.'));
    }
  };

  const handleMilestoneSubmit = async (form, milestoneId) => {
    if (milestoneId) {
      await api.put(`/projects/${id}/milestones/${milestoneId}`, form);
    } else {
      await api.post(`/projects/${id}/milestones`, form);
    }
  };

  const performMilestoneDelete = async () => {
    await api.delete(`/projects/${id}/milestones/${confirmDeleteMilestone._id}`);
    toast.success(`Milestone "${confirmDeleteMilestone.title}" was deleted.`);
    setConfirmDeleteMilestone(null);
    reload();
  };

  const performDeleteProject = async () => {
    await api.delete(`/projects/${id}`);
    toast.success(`"${project.name}" was deleted.`);
    navigate('/projects');
  };

  if (loading && project?._id !== id) {
    return (
      <PageShell title="Loading project…">
        <div style={{ padding: '48px 0' }}>
          <Spinner label="Loading project…" />
        </div>
      </PageShell>
    );
  }
  if (error || !project) {
    return (
      <PageShell title="Project not found">
        <Link to="/projects" className="back-link">
          ← All projects
        </Link>
        <div className="alert alert-error" role="alert">
          {error || 'This project could not be found.'}
          <button type="button" className="btn btn-sm" onClick={reload}>
            Try again
          </button>
        </div>
      </PageShell>
    );
  }

  const sortedMilestones = [...(project.milestones || [])].sort(
    (a, b) => new Date(a.dueDate) - new Date(b.dueDate)
  );

  const completedMilestones = sortedMilestones.filter((m) => m.status === 'completed').length;

  const milestonePct =
    sortedMilestones.length > 0 ? Math.round((completedMilestones / sortedMilestones.length) * 100) : 0;

  const tasksByMilestone = tasks.reduce((acc, t) => {
    const key = t.milestone || 'unassigned';
    if (!acc[key]) acc[key] = { total: 0, delivered: 0 };
    acc[key].total += 1;
    if (t.status === 'delivered') acc[key].delivered += 1;
    return acc;
  }, {});

  const unassignedTaskCount = tasksByMilestone.unassigned?.total || 0;

  return (
    <PageShell
      title={project.name}
      subtitle={project.client ? `Client: ${project.client}` : undefined}
      actions={
        isAdmin && (
          <button type="button" className="btn btn-danger" onClick={() => setConfirmDeleteProject(true)}>
            Delete project
          </button>
        )
      }
    >
      <style>{`
        .pd-progress-row {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-bottom: 16px;
        }
        .pd-progress-bar-wrap {
          flex: 1;
          max-width: 320px;
        }
        .pd-milestone-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 14px 18px;
          flex-wrap: wrap;
        }
        .pd-milestone-meta {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
          flex-wrap: wrap;
        }
        .pd-milestone-actions {
          display: flex;
          gap: 6px;
        }
        @media (max-width: 640px) {
          .pd-progress-row {
            flex-direction: column;
            align-items: stretch;
            gap: 8px;
          }
          .pd-progress-bar-wrap {
            max-width: none;
          }
        }
        @media (max-width: 480px) {
          .pd-milestone-row {
            padding: 12px 14px;
          }
          .pd-milestone-meta {
            width: 100%;
            justify-content: space-between;
          }
        }
      `}</style>

      <Link to="/projects" className="back-link">
        ← All projects
      </Link>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          marginBottom: 20,
          flexWrap: 'wrap',
        }}
      >
        <ProjectStatusBadge status={project.status} />
        {project.startDate && (
          <span
            className="mono"
            style={{
              fontSize: 12,
              color: 'var(--text-muted)',
            }}
          >
            Start: {formatDay(project.startDate)}
          </span>
        )}
        {project.targetEndDate && (
          <span
            className="mono"
            style={{
              fontSize: 12,
              color: 'var(--text-muted)',
            }}
          >
            Target end: {formatDay(project.targetEndDate)}
          </span>
        )}
      </div>

      {project.description && (
        <p
          style={{
            fontSize: 14,
            color: 'var(--text-secondary)',
            lineHeight: 1.6,
            marginBottom: 28,
            maxWidth: 720,
          }}
        >
          {project.description}
        </p>
      )}

      <div className="section-head">
        <h2 className="section-title">Milestones</h2>
        {isAdmin && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingMilestone(null);
              setShowMilestoneForm(true);
            }}
          >
            + Add milestone
          </button>
        )}
      </div>

      {sortedMilestones.length > 0 && (
        <div className="pd-progress-row">
          <div className="pd-progress-bar-wrap">
            <ProgressBar
              value={completedMilestones}
              max={sortedMilestones.length}
              color="var(--status-delivered)"
            />
          </div>
          <span
            className="mono"
            style={{
              fontSize: 12.5,
              color: 'var(--text-secondary)',
              whiteSpace: 'nowrap',
            }}
          >
            {completedMilestones} of {sortedMilestones.length} milestones completed ({milestonePct}%)
          </span>
        </div>
      )}

      {sortedMilestones.length === 0 ? (
        <div
          style={{
            border: '1px dashed var(--border-hairline)',
            borderRadius: 'var(--radius-lg)',
            padding: '28px 20px',
            textAlign: 'center',
            color: 'var(--text-muted)',
            fontSize: 13.5,
            marginBottom: 32,
          }}
        >
          No milestones yet.
        </div>
      ) : (
        <div
          style={{
            background: 'var(--bg-panel)',
            border: '1px solid var(--border-hairline-soft)',
            borderRadius: 'var(--radius-lg)',
            marginBottom: unassignedTaskCount > 0 ? 10 : 32,
            overflow: 'hidden',
          }}
        >
          {sortedMilestones.map((m, i) => (
            <div
              key={m._id}
              className="pd-milestone-row"
              style={{
                borderBottom:
                  i === sortedMilestones.length - 1 ? 'none' : '1px solid var(--border-hairline-soft)',
              }}
            >
              <div
                style={{
                  minWidth: 0,
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                  }}
                >
                  {m.title}
                </div>
                {m.description && (
                  <div
                    style={{
                      fontSize: 12.5,
                      color: 'var(--text-muted)',
                      marginTop: 2,
                    }}
                  >
                    {m.description}
                  </div>
                )}
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--text-muted)',
                    marginTop: 4,
                  }}
                >
                  {tasksByMilestone[m._id]?.total
                    ? `${tasksByMilestone[m._id].total} task${tasksByMilestone[m._id].total === 1 ? '' : 's'} · ${tasksByMilestone[m._id].delivered} delivered`
                    : 'No tasks linked'}
                </div>
              </div>
              <div className="pd-milestone-meta">
                <span
                  className="mono"
                  style={{
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Due {formatDay(m.dueDate)}
                </span>
                <MilestoneStatusBadge status={m.status} />
                {isAdmin && (
                  <div className="pd-milestone-actions">
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setEditingMilestone(m);
                        setShowMilestoneForm(true);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => setConfirmDeleteMilestone(m)}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {sortedMilestones.length > 0 && unassignedTaskCount > 0 && (
        <div
          style={{
            fontSize: 12.5,
            color: 'var(--text-muted)',
            marginBottom: 32,
          }}
        >
          {unassignedTaskCount} task{unassignedTaskCount === 1 ? '' : 's'} not linked to a milestone
        </div>
      )}

      <h2 className="section-title">Tasks in this project</h2>
      <TaskTable
        tasks={tasks}
        isAdmin={false}
        onStatusChange={handleStatusChange}
        onRowClick={(task) => setDetailTaskId(task._id)}
        emptyLabel="No tasks in this project yet."
      />

      {showMilestoneForm && (
        <MilestoneFormModal
          milestone={editingMilestone}
          onClose={() => setShowMilestoneForm(false)}
          onSaved={() => {
            setShowMilestoneForm(false);
            toast.success(editingMilestone ? 'Milestone updated.' : 'Milestone added.');
            reload();
          }}
          onSubmit={handleMilestoneSubmit}
        />
      )}

      {detailTaskId && <TaskDetailModal taskId={detailTaskId} onClose={() => setDetailTaskId(null)} />}

      {confirmDeleteMilestone && (
        <ConfirmModal
          title="Delete milestone"
          message={`Delete milestone "${confirmDeleteMilestone.title}"? Tasks linked to it will be unlinked.`}
          confirmLabel="Delete milestone"
          onConfirm={performMilestoneDelete}
          onClose={() => setConfirmDeleteMilestone(null)}
        />
      )}

      {confirmDeleteProject && (
        <ConfirmModal
          title="Delete project"
          message={`Delete "${project.name}"? This cannot be undone.`}
          confirmLabel="Delete project"
          onConfirm={performDeleteProject}
          onClose={() => setConfirmDeleteProject(false)}
        />
      )}
    </PageShell>
  );
}
