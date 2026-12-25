import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import PageShell from '../components/PageShell';
import ClientFormModal from '../components/ClientFormModal';
import DataTable from '../components/DataTable';
import Spinner from '../components/Spinner';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import useLoader from '../hooks/useLoader';
import { exactMoney } from '../utils/currency';
import { formatDay } from '../utils/date';
import { toast } from '../utils/toast';
import { CLIENT_STATUS_COLORS, INVOICE_STATUS_LABELS, INVOICE_STATUS_COLORS, pillStyle } from '../erp/badges';

const INVOICE_COLUMNS = [
  {
    key: 'number',
    label: 'Invoice #',
    variant: 'title',
    render: (inv) => <span className="dt-main mono">{inv.invoiceNumber}</span>,
  },
  {
    key: 'status',
    label: 'Status',
    render: (inv) => {
      const status = inv.isOverdue ? 'overdue' : inv.status;
      return <span style={pillStyle(INVOICE_STATUS_COLORS[status])}>{INVOICE_STATUS_LABELS[status]}</span>;
    },
  },
  { key: 'due', label: 'Due date', render: (inv) => formatDay(inv.dueDate) },
  { key: 'total', label: 'Total', mono: true, render: (inv) => exactMoney(inv.total) },
];

function BackLink() {
  return (
    <Link to="/clients" className="back-link">
      ← All clients
    </Link>
  );
}

export default function ClientDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const { loading, error, reload } = useLoader(
    () => api.get(`/clients/${id}`),
    (res) => setData(res.data),
    [id]
  );

  if (!data) {
    return (
      <PageShell title={loading ? 'Client' : 'Client not available'}>
        <BackLink />
        {loading ? (
          <div className="dt-message">
            <Spinner label="Loading client…" />
          </div>
        ) : (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
      </PageShell>
    );
  }

  const { client, invoices } = data;

  return (
    <PageShell
      title={client.name}
      subtitle={client.company || 'Client details'}
      actions={
        <button type="button" className="btn" onClick={() => setShowForm(true)}>
          Edit client
        </button>
      }
    >
      <BackLink />

      <div className="info-grid">
        <InfoCard label="Status">
          <span style={pillStyle(CLIENT_STATUS_COLORS[client.status])}>{client.status}</span>
        </InfoCard>
        <InfoCard label="Email">{client.email ? <a className="text-link" href={`mailto:${client.email}`}>{client.email}</a> : '—'}</InfoCard>
        <InfoCard label="Phone">{client.phone ? <a className="text-link" href={`tel:${client.phone}`}>{client.phone}</a> : '—'}</InfoCard>
        <InfoCard label="Industry">{client.industry || '—'}</InfoCard>
        {client.address && <InfoCard label="Address">{client.address}</InfoCard>}
      </div>

      {client.notes && <div className="note-box">{client.notes}</div>}

      {user.role === 'admin' && (
        <>
          <div className="section-head">
            <h2 className="section-title">Invoices</h2>
            <Link to="/invoices" className="section-link">
              Open Invoices →
            </Link>
          </div>
          <DataTable
            columns={INVOICE_COLUMNS}
            rows={invoices}
            minWidth={520}
            emptyLabel="No invoices for this client yet."
          />
        </>
      )}

      {showForm && (
        <ClientFormModal
          client={client}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            toast.success('Client updated.');
            reload();
          }}
          onSubmit={(form) => api.put(`/clients/${id}`, form)}
        />
      )}
    </PageShell>
  );
}

function InfoCard({ label, children }) {
  return (
    <div className="stat-tile">
      <div className="stat-tile-label">{label}</div>
      <div className="info-value">{children}</div>
    </div>
  );
}
