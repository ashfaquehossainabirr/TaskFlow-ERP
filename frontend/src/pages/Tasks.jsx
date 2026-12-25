import { useState } from 'react';
import PageShell from '../components/PageShell';
import TaskTable from '../components/TaskTable';
import TaskFormModal from '../components/TaskFormModal';
import TaskDetailModal from '../components/TaskDetailModal';
import ConfirmModal from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import { STATUS_LABELS, STATUS_ORDER } from '../utils/deadline';
import { canManageTasks } from '../utils/roles';
import useLoader from '../hooks/useLoader';
import SearchInput from '../components/SearchInput';
import { getErrorMessage } from '../utils/errors';
import { toast } from '../utils/toast';

export default function Tasks() {
  const { user } = useAuth();
  const isManager = canManageTasks(user.role);
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [detailTaskId, setDetailTaskId] = useState(null);
  const [confirmDeleteTask, setConfirmDeleteTask] = useState(null);

  const { loading, error, reload } = useLoader(
    () => {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (projectFilter) params.project = projectFilter;
      if (search.trim()) params.search = search.trim();
      return api.get('/tasks', { params });
    },
    (res) => setTasks(res.data),
    [statusFilter, projectFilter, search]
  );

  // Choices for the filters and the task form.
  useLoader(
    () =>
      Promise.all([
        api.get('/projects'),
        isManager ? api.get('/users', { params: { role: 'employee' } }) : Promise.resolve({ data: [] }),
      ]),
    ([projectsRes, employeesRes]) => {
      setProjects(projectsRes.data);
      setEmployees(employeesRes.data);
    },
    [isManager]
  );

  const handleStatusChange = async (task, status) => {
    const setStatus = (value) =>
      setTasks((list) => list.map((t) => (t._id === task._id ? { ...t, status: value } : t)));
    setStatus(status);
    try {
      await api.patch(`/tasks/${task._id}/status`, { status });
    } catch (err) {
      setStatus(task.status);
      toast.error(getErrorMessage(err, 'Failed to update status'));
    }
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
    setTasks((list) => list.filter((t) => t._id !== confirmDeleteTask._id));
    toast.success(`"${confirmDeleteTask.title}" was deleted.`);
    setConfirmDeleteTask(null);
  };

  return (
    <PageShell
      title={isManager ? 'All Tasks' : 'My Tasks'}
      subtitle={
        isManager
          ? 'Create, assign, and track every task across the team.'
          : 'Update the status of tasks assigned to you.'
      }
      actions={
        isManager && (
          <button
            onClick={() => {
              setEditingTask(null);
              setShowForm(true);
            }}
            type="button"
            className="btn btn-primary"
          >
            + New task
          </button>
        )
      }
    >
      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search tasks by title…" />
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
        <select
          className="field"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {STATUS_ORDER.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      <TaskTable
        tasks={tasks}
        isAdmin={isManager}
        loading={loading}
        error={error}
        onRetry={reload}
        onStatusChange={handleStatusChange}
        onEdit={(task) => {
          setEditingTask(task);
          setShowForm(true);
        }}
        onDelete={setConfirmDeleteTask}
        onRowClick={(task) => setDetailTaskId(task._id)}
        emptyLabel={search || statusFilter || projectFilter ? 'No tasks match your filters.' : 'No tasks yet.'}
      />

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
