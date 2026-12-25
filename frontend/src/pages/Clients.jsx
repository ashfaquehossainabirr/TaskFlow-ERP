import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageShell from '../components/PageShell';
import ClientFormModal from '../components/ClientFormModal';
import ConfirmModal from '../components/ConfirmModal';
import DataTable from '../components/DataTable';
import SearchInput from '../components/SearchInput';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import useLoader from '../hooks/useLoader';
import { toast } from '../utils/toast';
import { CLIENT_STATUS_COLORS, pillStyle } from '../erp/badges';

export default function Clients() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin'; // the API lets only admins delete clients
  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const { loading, error, reload } = useLoader(
    () => api.get('/clients', { params: search.trim() ? { search: search.trim() } : {} }),
    (res) => setClients(res.data),
    [search]
  );

  const openForm = (client = null) => {
    setEditingClient(client);
    setShowForm(true);
  };

  const handleSubmit = async (form, id) => {
    if (id) {
      await api.put(`/clients/${id}`, form);
    } else {
      await api.post('/clients', form);
    }
  };

  const performDelete = async () => {
    await api.delete(`/clients/${confirmDelete._id}`);
    setClients((list) => list.filter((c) => c._id !== confirmDelete._id));
    toast.success(`${confirmDelete.name} was deleted.`);
    setConfirmDelete(null);
  };

  const columns = [
    {
      key: 'name',
      label: 'Name',
      variant: 'title',
      render: (c) => (
        <Link to={`/clients/${c._id}`} className="dt-main text-link">
          {c.name}
        </Link>
      ),
    },
    { key: 'company', label: 'Company', render: (c) => c.company || '—' },
    { key: 'email', label: 'Email', render: (c) => c.email || '—' },
    { key: 'industry', label: 'Industry', render: (c) => c.industry || '—' },
    {
      key: 'status',
      label: 'Status',
      render: (c) => <span style={pillStyle(CLIENT_STATUS_COLORS[c.status])}>{c.status}</span>,
    },
    {
      key: 'actions',
      variant: 'actions',
      render: (c) => (
        <div className="btn-row">
          <button type="button" className="btn btn-sm" onClick={() => openForm(c)}>
            Edit
          </button>
          {isAdmin && (
            <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(c)}>
              Delete
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <PageShell
      title="Clients"
      subtitle="Companies and contacts you do business with."
      actions={
        <button type="button" className="btn btn-primary" onClick={() => openForm()}>
          + New client
        </button>
      }
    >
      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by name, company, email…" />
      </div>

      <DataTable
        columns={columns}
        rows={clients}
        loading={loading}
        loadingLabel="Loading clients…"
        error={error}
        onRetry={reload}
        minWidth={760}
        emptyLabel={
          search.trim() ? 'No clients match your search.' : 'No clients yet. Convert a won lead or add one directly.'
        }
      />

      {showForm && (
        <ClientFormModal
          client={editingClient}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            toast.success(editingClient ? 'Client updated.' : 'Client added.');
            reload();
          }}
          onSubmit={handleSubmit}
        />
      )}

      {confirmDelete && (
        <ConfirmModal
          title="Delete client"
          message={`Delete ${confirmDelete.name}? This cannot be undone.`}
          confirmLabel="Delete client"
          onConfirm={performDelete}
          onClose={() => setConfirmDelete(null)}
        />
      )}
    </PageShell>
  );
}
