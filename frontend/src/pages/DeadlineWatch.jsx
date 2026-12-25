import { useState } from 'react';
import PageShell from '../components/PageShell';
import TaskTable from '../components/TaskTable';
import TaskDetailModal from '../components/TaskDetailModal';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import useLoader from '../hooks/useLoader';
import { getErrorMessage } from '../utils/errors';
import { canManageTasks } from '../utils/roles';
import { toast } from '../utils/toast';

export default function DeadlineWatch() {
  const { user } = useAuth();
  const isManager = canManageTasks(user.role);
  const [tasks, setTasks] = useState([]);
  const [detailTaskId, setDetailTaskId] = useState(null);

  const { loading, error, reload } = useLoader(
    () => api.get('/tasks/deadlines/upcoming'),
    (res) => setTasks(res.data),
    []
  );

  const handleStatusChange = async (task, status) => {
    const setStatus = (value) =>
      setTasks((list) => list.map((t) => (t._id === task._id ? { ...t, status: value } : t)));
    setStatus(status);
    try {
      await api.patch(`/tasks/${task._id}/status`, { status });
      if (status === 'delivered' || status === 'cancelled') {
        setTasks((list) => list.filter((t) => t._id !== task._id));
        toast.success(`"${task.title}" is off the watch list.`);
      }
    } catch (err) {
      setStatus(task.status);
      toast.error(getErrorMessage(err, 'Failed to update status'));
    }
  };

  const scope = isManager ? 'across the team' : 'assigned to you';

  return (
    <PageShell title="Deadline Watch" subtitle="Every open task due in 3 days or less, soonest first.">
      {!loading && !error && tasks.length > 0 && (
        <div className="alert alert-warning">
          {tasks.length === 1 ? `1 task ${scope} needs attention.` : `${tasks.length} tasks ${scope} need attention.`}
        </div>
      )}

      <TaskTable
        tasks={tasks}
        isAdmin={isManager}
        showActions={false}
        loading={loading}
        error={error}
        onRetry={reload}
        onStatusChange={handleStatusChange}
        onRowClick={(task) => setDetailTaskId(task._id)}
        emptyLabel="Nothing due within 3 days. You're clear."
      />

      {detailTaskId && <TaskDetailModal taskId={detailTaskId} onClose={() => setDetailTaskId(null)} />}
    </PageShell>
  );
}
