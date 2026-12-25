import { useMemo, useState } from 'react';
import PageShell from '../components/PageShell';
import InvoiceFormModal from '../components/InvoiceFormModal';
import ConfirmModal from '../components/ConfirmModal';
import DataTable from '../components/DataTable';
import SearchInput from '../components/SearchInput';
import StatGrid from '../components/StatGrid';
import api from '../api/axios';
import useLoader from '../hooks/useLoader';
import { downloadFile } from '../utils/download';
import { exactMoney } from '../utils/currency';
import { formatDay } from '../utils/date';
import { getErrorMessage } from '../utils/errors';
import { toast } from '../utils/toast';
import { INVOICE_STATUS_LABELS, INVOICE_STATUS_COLORS, pillStyle } from '../erp/badges';

export default function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [clients, setClients] = useState([]);
  const [projects, setProjects] = useState([]);
  const [stats, setStats] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const { loading, error, reload } = useLoader(
    () =>
      Promise.all([
        api.get('/invoices', { params: statusFilter ? { status: statusFilter } : {} }),
        api.get('/clients'),
        api.get('/projects'),
        api.get('/invoices/stats'),
      ]),
    ([invRes, clientsRes, projectsRes, statsRes]) => {
      setInvoices(invRes.data);
      setClients(clientsRes.data);
      setProjects(projectsRes.data);
      setStats(statsRes.data);
    },
    [statusFilter]
  );

  const openForm = (invoice = null) => {
    setEditingInvoice(invoice);
    setShowForm(true);
  };

  const handleSubmit = async (form, id) => {
    if (id) {
      await api.put(`/invoices/${id}`, form);
    } else {
      await api.post('/invoices', form);
    }
  };

  const handleDownloadPdf = async (inv) => {
    setBusyId(`pdf-${inv._id}`);
    try {
      await downloadFile(`/invoices/${inv._id}/pdf`, `${inv.invoiceNumber}.pdf`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to download this invoice PDF.'));
    } finally {
      setBusyId(null);
    }
  };

  const markPaid = async (inv) => {
    setBusyId(`paid-${inv._id}`);
    try {
      await api.patch(`/invoices/${inv._id}/mark-paid`);
      toast.success(`${inv.invoiceNumber} marked as paid.`);
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to mark this invoice as paid.'));
    } finally {
      setBusyId(null);
    }
  };

  const performDelete = async () => {
    await api.delete(`/invoices/${confirmDelete._id}`);
    toast.success(`${confirmDelete.invoiceNumber} was deleted.`);
    setConfirmDelete(null);
    reload();
  };

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter((inv) =>
      [inv.invoiceNumber, inv.client?.name, inv.client?.company, inv.project?.name].some((text) =>
        (text || '').toLowerCase().includes(q)
      )
    );
  }, [invoices, search]);

  const columns = [
    {
      key: 'number',
      label: 'Invoice #',
      variant: 'title',
      nowrap: true,
      render: (inv) => <span className="dt-main mono">{inv.invoiceNumber}</span>,
    },
    {
      key: 'client',
      label: 'Client',
      render: (inv) => (
        <>
          <div>{inv.client?.name || '—'}</div>
          {inv.client?.company && <div className="dt-sub">{inv.client.company}</div>}
        </>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (inv) => {
        // A sent invoice past its due date is overdue even if nobody changed its status.
        const status = inv.isOverdue ? 'overdue' : inv.status;
        return <span style={pillStyle(INVOICE_STATUS_COLORS[status])}>{INVOICE_STATUS_LABELS[status]}</span>;
      },
    },
    { key: 'issued', label: 'Issue date', nowrap: true, render: (inv) => formatDay(inv.issueDate) },
    { key: 'due', label: 'Due date', nowrap: true, render: (inv) => formatDay(inv.dueDate) },
    { key: 'total', label: 'Total', mono: true, render: (inv) => exactMoney(inv.total) },
    {
      key: 'actions',
      variant: 'actions',
      render: (inv) => (
        <div className="btn-row">
          {inv.status !== 'paid' && inv.status !== 'cancelled' && (
            <button
              type="button"
              className="btn btn-sm btn-success"
              onClick={() => markPaid(inv)}
              disabled={busyId === `paid-${inv._id}`}
            >
              Mark paid
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => handleDownloadPdf(inv)}
            disabled={busyId === `pdf-${inv._id}`}
          >
            {busyId === `pdf-${inv._id}` ? 'Preparing…' : 'PDF'}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => openForm(inv)}>
            Edit
          </button>
          <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(inv)}>
            Delete
          </button>
        </div>
      ),
    },
  ];

  let emptyLabel = 'No invoices yet.';
  if (search.trim()) emptyLabel = `No invoices match "${search}".`;
  else if (statusFilter) emptyLabel = `No ${INVOICE_STATUS_LABELS[statusFilter].toLowerCase()} invoices.`;

  return (
    <PageShell
      title="Invoices"
      subtitle="Bill clients and track what's outstanding."
      actions={
        <button type="button" className="btn btn-primary" onClick={() => openForm()}>
          + New invoice
        </button>
      }
    >
      <StatGrid
        items={[
          { label: 'Outstanding', value: exactMoney(stats?.outstanding) },
          { label: 'Paid this month', value: exactMoney(stats?.paidThisMonth) },
          { label: 'Overdue invoices', value: stats?.overdueCount ?? 0 },
          { label: 'Total invoices', value: stats?.totalInvoices ?? 0 },
        ]}
      />

      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by number, client, or project…" />
        <select
          className="field"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {Object.entries(INVOICE_STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        {search && (
          <span className="toolbar-note">
            {filteredInvoices.length} of {invoices.length} match
          </span>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={filteredInvoices}
        loading={loading}
        loadingLabel="Loading invoices…"
        error={error}
        onRetry={reload}
        minWidth={940}
        emptyLabel={emptyLabel}
      />

      {showForm && (
        <InvoiceFormModal
          invoice={editingInvoice}
          clients={clients}
          projects={projects}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            toast.success(editingInvoice ? 'Invoice updated.' : 'Invoice created.');
            reload();
          }}
          onSubmit={handleSubmit}
        />
      )}

      {confirmDelete && (
        <ConfirmModal
          title="Delete invoice"
          message={`Delete ${confirmDelete.invoiceNumber}? This cannot be undone.`}
          confirmLabel="Delete invoice"
          onConfirm={performDelete}
          onClose={() => setConfirmDelete(null)}
        />
      )}
    </PageShell>
  );
}
