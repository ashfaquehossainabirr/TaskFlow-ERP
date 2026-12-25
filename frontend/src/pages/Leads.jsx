import { useMemo, useState } from 'react';
import PageShell from '../components/PageShell';
import LeadFormModal from '../components/LeadFormModal';
import ConfirmModal from '../components/ConfirmModal';
import DataTable from '../components/DataTable';
import SearchInput from '../components/SearchInput';
import api from '../api/axios';
import useLoader from '../hooks/useLoader';
import { exactMoney } from '../utils/currency';
import { getErrorMessage } from '../utils/errors';
import { toast } from '../utils/toast';
import { LEAD_STATUS_LABELS, LEAD_STATUS_COLORS, LEAD_SOURCE_LABELS, pillStyle } from '../erp/badges';

export default function Leads() {
  const [leads, setLeads] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [openPipeline, setOpenPipeline] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [convertingId, setConvertingId] = useState(null);

  const { loading, error, reload } = useLoader(
    () => {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      return Promise.all([
        api.get('/leads', { params }),
        api.get('/attendance/roster'),
        api.get('/leads/stats'),
      ]);
    },
    ([leadsRes, rosterRes, statsRes]) => {
      setLeads(leadsRes.data);
      setTeamMembers(rosterRes.data);
      setOpenPipeline(statsRes.data.openPipelineValue);
    },
    [search, statusFilter]
  );

  const openForm = (lead = null) => {
    setEditingLead(lead);
    setShowForm(true);
  };

  const handleSubmit = async (form, id) => {
    if (id) {
      await api.put(`/leads/${id}`, form);
    } else {
      await api.post('/leads', form);
    }
  };

  const handleConvert = async (lead) => {
    setConvertingId(lead._id);
    try {
      await api.post(`/leads/${lead._id}/convert`);
      toast.success(`${lead.name} was converted to a client.`);
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to convert lead'));
    } finally {
      setConvertingId(null);
    }
  };

  const performDelete = async () => {
    await api.delete(`/leads/${confirmDelete._id}`);
    toast.success(`${confirmDelete.name} was deleted.`);
    setConfirmDelete(null);
    reload();
  };

  const columns = useMemo(
    () => [
      {
        key: 'contact',
        label: 'Contact',
        variant: 'title',
        render: (l) => (
          <>
            <div className="dt-main">{l.name}</div>
            {l.email && <div className="dt-sub">{l.email}</div>}
          </>
        ),
      },
      { key: 'company', label: 'Company', render: (l) => l.company || '—' },
      { key: 'source', label: 'Source', render: (l) => LEAD_SOURCE_LABELS[l.source] || l.source },
      {
        key: 'status',
        label: 'Status',
        render: (l) => <span style={pillStyle(LEAD_STATUS_COLORS[l.status])}>{LEAD_STATUS_LABELS[l.status]}</span>,
      },
      { key: 'value', label: 'Value', mono: true, render: (l) => exactMoney(l.estimatedValue) },
      { key: 'assigned', label: 'Assigned to', render: (l) => l.assignedTo?.name || '—' },
      {
        key: 'actions',
        variant: 'actions',
        render: (l) => (
          <div className="btn-row">
            {!l.convertedToClient && l.status !== 'lost' && (
              <button
                type="button"
                className="btn btn-sm btn-success"
                onClick={() => handleConvert(l)}
                disabled={convertingId === l._id}
              >
                {convertingId === l._id ? 'Converting…' : 'Convert to client'}
              </button>
            )}
            <button type="button" className="btn btn-sm" onClick={() => openForm(l)}>
              Edit
            </button>
            <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(l)}>
              Delete
            </button>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [convertingId]
  );

  const isFiltered = Boolean(search.trim() || statusFilter);

  return (
    <PageShell
      title="Leads"
      subtitle={`Sales pipeline: ${exactMoney(openPipeline)} in open opportunities.`}
      actions={
        <button type="button" className="btn btn-primary" onClick={() => openForm()}>
          + New lead
        </button>
      }
    >
      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by name, company, email…" />
        <select
          className="field"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {Object.entries(LEAD_STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>

      <DataTable
        columns={columns}
        rows={leads}
        loading={loading}
        loadingLabel="Loading leads…"
        error={error}
        onRetry={reload}
        minWidth={940}
        emptyLabel={
          isFiltered
            ? 'No leads match your filters.'
            : 'No leads yet. Add your first one to start tracking the pipeline.'
        }
      />

      {showForm && (
        <LeadFormModal
          lead={editingLead}
          teamMembers={teamMembers}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            toast.success(editingLead ? 'Lead updated.' : 'Lead added.');
            reload();
          }}
          onSubmit={handleSubmit}
        />
      )}

      {confirmDelete && (
        <ConfirmModal
          title="Delete lead"
          message={`Delete ${confirmDelete.name}? This cannot be undone.`}
          confirmLabel="Delete lead"
          onConfirm={performDelete}
          onClose={() => setConfirmDelete(null)}
        />
      )}
    </PageShell>
  );
}
