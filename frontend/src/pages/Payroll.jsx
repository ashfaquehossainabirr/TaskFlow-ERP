import { useMemo, useState } from 'react';
import PageShell from '../components/PageShell';
import PayrollEditModal from '../components/PayrollEditModal';
import ConfirmModal from '../components/ConfirmModal';
import DataTable from '../components/DataTable';
import DatePicker from '../components/DatePicker';
import SearchInput from '../components/SearchInput';
import StatGrid from '../components/StatGrid';
import api from '../api/axios';
import useLoader from '../hooks/useLoader';
import { downloadFile } from '../utils/download';
import { exactBDT } from '../utils/currency';
import { currentMonthKey, formatMonthKey } from '../utils/date';
import { getErrorMessage } from '../utils/errors';
import { toast } from '../utils/toast';
import { PAYROLL_STATUS_COLORS, pillStyle } from '../erp/badges';

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function describeResult({ created, removed, skipped }, regenerate) {
  const parts = [`${plural(created, 'payslip')} generated`];
  if (regenerate && removed) parts.push(`${removed} pending replaced with fresh attendance data`);
  if (skipped) parts.push(`${skipped} ${regenerate ? 'already paid and left unchanged' : 'already had a payslip'}`);
  return `${parts.join(', ')}.`;
}

function deductionReasons(attendance = {}) {
  return [
    attendance.absentDays > 0 && `${attendance.absentDays}d absent`,
    attendance.halfDays > 0 && `${attendance.halfDays}d half-day`,
    attendance.lateDays > 0 && `${attendance.lateDays}d late`,
    attendance.unsetDays > 0 && `${attendance.unsetDays}d N/A`,
  ]
    .filter(Boolean)
    .join(' · ');
}

export default function Payroll() {
  const [month, setMonth] = useState(currentMonthKey());
  const [records, setRecords] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);

  const { loading, error, reload } = useLoader(
    () => api.get('/payroll', { params: { month } }),
    (res) => setRecords(res.data),
    [month]
  );

  const handleDownloadPdf = async (record) => {
    setBusyId(`pdf-${record._id}`);
    try {
      await downloadFile(
        `/payroll/${record._id}/pdf`,
        `Payslip-${record.employee?.name || 'employee'}-${record.month}.pdf`
      );
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to download this payslip PDF.'));
    } finally {
      setBusyId(null);
    }
  };

  const generate = async (regenerate) => {
    setGenerating(true);
    try {
      const res = await api.post('/payroll/generate', { month, regenerate });
      toast.success(describeResult(res.data, regenerate));
      reload();
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerate = () =>
    generate(false).catch((err) => toast.error(getErrorMessage(err, 'Failed to generate payroll')));

  const performRegenerate = async () => {
    await generate(true);
    setConfirmRegenerate(false);
  };

  const handleSubmit = async (form, id) => {
    await api.put(`/payroll/${id}`, form);
  };

  const markPaid = async (record) => {
    setBusyId(`paid-${record._id}`);
    try {
      await api.patch(`/payroll/${record._id}/mark-paid`);
      toast.success(`${record.employee?.name || 'Payslip'} marked as paid.`);
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to mark this payslip as paid.'));
    } finally {
      setBusyId(null);
    }
  };

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => {
      const name = (r.employee?.name || '').toLowerCase();
      const designation = (r.employee?.designation || '').toLowerCase();
      const department = (r.employee?.department || '').toLowerCase();
      return name.includes(q) || designation.includes(q) || department.includes(q);
    });
  }, [records, search]);

  const totals = useMemo(() => {
    const netTotal = filteredRecords.reduce((sum, r) => sum + r.netPay, 0);
    const paidTotal = filteredRecords.filter((r) => r.status === 'paid').reduce((sum, r) => sum + r.netPay, 0);
    return { netTotal, paidTotal, pendingTotal: netTotal - paidTotal };
  }, [filteredRecords]);

  const columns = [
    {
      key: 'employee',
      label: 'Employee',
      variant: 'title',
      render: (r) => (
        <>
          <div className="dt-main">{r.employee?.name || 'Deleted employee'}</div>
          <div className="dt-sub">{r.employee?.designation || r.employee?.department || ''}</div>
        </>
      ),
    },
    {
      key: 'present',
      label: 'Present',
      render: (r) => (
        <>
          <span className="mono">
            {r.attendance?.totalDaysInMonth > 0
              ? `${r.attendance.presentDays || 0}/${r.attendance.totalDaysInMonth}`
              : '—'}
          </span>
          {r.attendance?.halfDays > 0 && <div className="dt-sub">+{r.attendance.halfDays}d half-day</div>}
        </>
      ),
    },
    { key: 'base', label: 'Base', mono: true, render: (r) => exactBDT(r.baseSalary) },
    { key: 'extras', label: 'Allow. + bonus', mono: true, render: (r) => exactBDT(r.allowances + r.bonus) },
    {
      key: 'deductions',
      label: 'Deductions',
      render: (r) => (
        <>
          <span className="mono">{exactBDT(r.deductions)}</span>
          <div className="dt-sub">{deductionReasons(r.attendance)}</div>
        </>
      ),
    },
    { key: 'net', label: 'Net pay', mono: true, render: (r) => <strong>{exactBDT(r.netPay)}</strong> },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <span style={pillStyle(PAYROLL_STATUS_COLORS[r.status])}>{r.status}</span>,
    },
    {
      key: 'actions',
      variant: 'actions',
      render: (r) => (
        <div className="btn-row">
          {r.status !== 'paid' && (
            <button
              type="button"
              className="btn btn-sm btn-success"
              onClick={() => markPaid(r)}
              disabled={busyId === `paid-${r._id}`}
            >
              Mark paid
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => handleDownloadPdf(r)}
            disabled={busyId === `pdf-${r._id}`}
          >
            {busyId === `pdf-${r._id}` ? 'Preparing…' : 'PDF'}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setEditingRecord(r)}>
            Edit
          </button>
        </div>
      ),
    },
  ];

  return (
    <PageShell
      title="Payroll"
      subtitle="Generate and manage monthly payslips from employee salaries."
      actions={
        <>
          <DatePicker
            mode="month"
            required
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="field page-date"
          />
          <button
            type="button"
            className="btn"
            onClick={() => setConfirmRegenerate(true)}
            disabled={generating}
            title="Delete pending payslips for this month and rebuild them from the latest attendance data. Paid payslips are never touched."
          >
            Regenerate
          </button>
          <button type="button" className="btn btn-primary" onClick={handleGenerate} disabled={generating}>
            {generating ? 'Working…' : 'Generate payroll'}
          </button>
        </>
      }
    >
      <StatGrid
        items={[
          { label: 'Total payroll', value: exactBDT(totals.netTotal) },
          { label: 'Paid out', value: exactBDT(totals.paidTotal), color: 'var(--status-delivered)' },
          { label: 'Pending', value: exactBDT(totals.pendingTotal), color: 'var(--status-hold)' },
        ]}
      />

      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by employee, role, or department…" />
        {search && (
          <span className="toolbar-note">
            {filteredRecords.length} of {records.length} match
          </span>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={filteredRecords}
        loading={loading}
        loadingLabel="Loading payroll…"
        error={error}
        onRetry={reload}
        minWidth={980}
        emptyLabel={
          search.trim()
            ? `No payslips match "${search}".`
            : `No payslips for ${formatMonthKey(month)} yet. Use "Generate payroll" to create them.`
        }
      />

      {editingRecord && (
        <PayrollEditModal
          record={editingRecord}
          onClose={() => setEditingRecord(null)}
          onSaved={() => {
            setEditingRecord(null);
            toast.success('Payslip updated.');
            reload();
          }}
          onSubmit={handleSubmit}
        />
      )}

      {confirmRegenerate && (
        <ConfirmModal
          title="Regenerate payroll"
          message={`Regenerate payroll for ${formatMonthKey(month)}? Every pending payslip for this month will be deleted and rebuilt from the latest attendance data. Any manual edits or notes on those payslips will be lost. Payslips already marked "paid" are never touched.`}
          confirmLabel="Regenerate payroll"
          busyLabel="Regenerating…"
          onConfirm={performRegenerate}
          onClose={() => setConfirmRegenerate(false)}
        />
      )}
    </PageShell>
  );
}
