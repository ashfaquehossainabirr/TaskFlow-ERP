import DataTable from './DataTable';
import StatusBadge from './StatusBadge';
import DeadlineChip from './DeadlineChip';
import { STATUS_LABELS } from '../utils/deadline';
import { formatMoney, exactMoney } from '../utils/currency';

const STATUS_OPTIONS = Object.keys(STATUS_LABELS);
const PRIORITY_COLORS = {
  low: 'var(--text-muted)',
  medium: 'var(--text-info)',
  high: 'var(--text-warning)',
  urgent: 'var(--text-error)',
};

export default function TaskTable({
  tasks,
  isAdmin,
  onStatusChange,
  onEdit,
  onDelete,
  onRowClick,
  emptyLabel,
  showActions = true,
  loading = false,
  error = '',
  onRetry,
}) {
  const columns = [
    {
      key: 'task',
      label: 'Task',
      variant: 'title',
      render: (task) => (
        <>
          <div className="dt-main">{task.title}</div>
          {task.description && <div className="dt-sub dt-clamp">{task.description}</div>}
        </>
      ),
    },
    { key: 'project', label: 'Project', render: (task) => task.project?.name || '—' },
    {
      key: 'value',
      label: 'Value',
      mono: true,
      render: (task) =>
        task.projectValue === null || task.projectValue === undefined ? (
          '—'
        ) : (
          <span title={exactMoney(task.projectValue)}>${formatMoney(task.projectValue)}</span>
        ),
    },
    isAdmin && {
      key: 'assignee',
      label: 'Assigned to',
      render: (task) => (
        <>
          <div>{task.assignedTo?.name || '—'}</div>
          {task.assignedTo?.department && <div className="dt-sub">{task.assignedTo.department}</div>}
        </>
      ),
    },
    {
      key: 'priority',
      label: 'Priority',
      render: (task) => (
        <span className="priority-tag" style={{ color: PRIORITY_COLORS[task.priority] || 'var(--text-secondary)' }}>
          {task.priority}
        </span>
      ),
    },
    {
      key: 'deadline',
      label: 'Deadline',
      render: (task) => <DeadlineChip deadline={task.deadline} status={task.status} />,
    },
    {
      key: 'status',
      label: 'Status',
      stopClick: true,
      render: (task) =>
        onStatusChange ? (
          <select
            className="field field-sm"
            value={task.status}
            onChange={(e) => onStatusChange(task, e.target.value)}
            aria-label={`Status of ${task.title}`}
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        ) : (
          <StatusBadge status={task.status} />
        ),
    },
    isAdmin &&
      showActions && {
        key: 'actions',
        variant: 'actions',
        render: (task) => (
          <div className="btn-row">
            <button type="button" className="btn btn-sm" onClick={() => onEdit(task)}>
              Edit
            </button>
            <button type="button" className="btn btn-sm btn-danger" onClick={() => onDelete(task)}>
              Delete
            </button>
          </div>
        ),
      },
  ].filter(Boolean);

  return (
    <DataTable
      columns={columns}
      rows={tasks || []}
      onRowClick={onRowClick}
      minWidth={isAdmin ? 900 : 700}
      loading={loading}
      loadingLabel="Loading tasks…"
      error={error}
      onRetry={onRetry}
      emptyLabel={emptyLabel || 'No tasks to show yet.'}
    />
  );
}
