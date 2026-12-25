import { useMemo, useState } from 'react';
import PageShell from '../components/PageShell';
import UserFormModal from '../components/UserFormModal';
import ConfirmModal from '../components/ConfirmModal';
import DataTable from '../components/DataTable';
import SearchInput from '../components/SearchInput';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import useLoader from '../hooks/useLoader';
import { toast } from '../utils/toast';
import { pillStyle } from '../erp/badges';

const ROLE_COLORS = {
  admin: 'var(--accent-cyan)',
  manager: 'var(--status-hold)',
  employee: 'var(--text-secondary)',
};

export default function Users() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [confirmDeleteUser, setConfirmDeleteUser] = useState(null);

  // The whole team is loaded once and filtered here, so the manager list used by
  // the table and the form stays complete while searching.
  const { loading, error, reload } = useLoader(() => api.get('/users'), (res) => setUsers(res.data), []);

  const managers = useMemo(() => users.filter((u) => u.role === 'manager'), [users]);
  const managerNameById = useMemo(() => Object.fromEntries(managers.map((m) => [m._id, m.name])), [managers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter(
      (u) =>
        (!roleFilter || u.role === roleFilter) &&
        (!q || [u.name, u.email, u.department].some((text) => (text || '').toLowerCase().includes(q)))
    );
  }, [users, search, roleFilter]);

  const openForm = (user = null) => {
    setEditingUser(user);
    setShowForm(true);
  };

  const handleSubmit = async (form, userId) => {
    if (userId) {
      await api.put(`/users/${userId}`, form);
    } else {
      await api.post('/users', form);
    }
  };

  // Why this account can't be deleted, or '' when it can.
  const deleteBlockedReason = (target) => {
    if (target._id === currentUser._id) return 'You cannot delete your own account';
    if (target.isMainAdmin) return 'The main admin account cannot be deleted';
    if (target.role === 'admin' && !currentUser.isMainAdmin) {
      return 'Only the main admin can delete another admin account';
    }
    return '';
  };

  const performDelete = async () => {
    await api.delete(`/users/${confirmDeleteUser._id}`);
    setUsers((list) => list.filter((u) => u._id !== confirmDeleteUser._id));
    toast.success(`${confirmDeleteUser.name} was deleted.`);
    setConfirmDeleteUser(null);
  };

  const columns = [
    {
      key: 'name',
      label: 'Name',
      variant: 'title',
      render: (u) => (
        <>
          <div className="dt-main">{u.name}</div>
          <div className="dt-sub">{u.email}</div>
        </>
      ),
    },
    {
      key: 'role',
      label: 'Role',
      nowrap: true,
      render: (u) => (
        <>
          <span style={pillStyle(ROLE_COLORS[u.role] || 'var(--text-secondary)')}>{u.role}</span>
          {u.isMainAdmin && <span className="badge-solid">Main</span>}
        </>
      ),
    },
    {
      key: 'manager',
      label: 'Reports to',
      render: (u) => (u.role === 'employee' && managerNameById[u.manager]) || '—',
    },
    { key: 'department', label: 'Department', render: (u) => u.department || '—' },
    {
      key: 'status',
      label: 'Status',
      render: (u) => (
        <span style={pillStyle(u.isActive ? 'var(--status-delivered)' : 'var(--status-cancelled)')}>
          {u.isActive ? 'Active' : 'Deactivated'}
        </span>
      ),
    },
    {
      key: 'actions',
      variant: 'actions',
      render: (u) => {
        const blocked = deleteBlockedReason(u);
        return (
          <div className="btn-row">
            <button type="button" className="btn btn-sm" onClick={() => openForm(u)}>
              Edit
            </button>
            <button
              type="button"
              className="btn btn-sm btn-danger"
              onClick={() => setConfirmDeleteUser(u)}
              disabled={Boolean(blocked)}
              title={blocked || undefined}
            >
              Delete
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <PageShell
      title="Team & Access"
      subtitle="Create admin, manager, and employee accounts, and manage who can log in."
      actions={
        <button type="button" className="btn btn-primary" onClick={() => openForm()}>
          + New user
        </button>
      }
    >
      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by name, email, or department…" />
        <select
          className="field"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label="Filter by role"
        >
          <option value="">All roles</option>
          <option value="admin">Admins</option>
          <option value="manager">Managers</option>
          <option value="employee">Employees</option>
        </select>
      </div>

      <DataTable
        columns={columns}
        rows={filteredUsers}
        loading={loading}
        loadingLabel="Loading users…"
        error={error}
        onRetry={reload}
        minWidth={760}
        emptyLabel={search || roleFilter ? 'No users match your filters.' : 'No users yet.'}
      />

      {showForm && (
        <UserFormModal
          user={editingUser}
          managers={managers}
          currentUser={currentUser}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            toast.success(editingUser ? 'User updated.' : 'User created.');
            reload();
          }}
          onSubmit={handleSubmit}
        />
      )}

      {confirmDeleteUser && (
        <ConfirmModal
          title="Delete user"
          message={`Delete ${confirmDeleteUser.name}? This cannot be undone.`}
          confirmLabel="Delete user"
          onConfirm={performDelete}
          onClose={() => setConfirmDeleteUser(null)}
        />
      )}
    </PageShell>
  );
}
