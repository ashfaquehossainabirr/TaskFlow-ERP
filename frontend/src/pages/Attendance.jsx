import { useMemo, useState } from 'react';
import PageShell from '../components/PageShell';
import ConfirmModal from '../components/ConfirmModal';
import DataTable from '../components/DataTable';
import DatePicker from '../components/DatePicker';
import SearchInput from '../components/SearchInput';
import StatGrid from '../components/StatGrid';
import api from '../api/axios';
import useLoader from '../hooks/useLoader';
import { dayRange, formatDay, todayKey } from '../utils/date';
import { getErrorMessage } from '../utils/errors';
import { toast } from '../utils/toast';
import { ATTENDANCE_STATUS_LABELS, ATTENDANCE_STATUS_COLORS } from '../erp/badges';

const matchesEmployee = (emp, query) =>
  [emp.name, emp.email, emp.department].some((text) => (text || '').toLowerCase().includes(query));

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

export default function Attendance() {
  const [date, setDate] = useState(todayKey);
  const [roster, setRoster] = useState([]);
  const [saved, setSaved] = useState({}); // employeeId -> status stored on the server
  const [draft, setDraft] = useState({}); // employeeId -> status changed here, not saved yet
  const [saving, setSaving] = useState(false);
  const [pendingDate, setPendingDate] = useState(''); // date to open once unsaved changes are discarded
  const [search, setSearch] = useState('');

  const [offDayOpen, setOffDayOpen] = useState(false);
  const [offDayStart, setOffDayStart] = useState(todayKey);
  const [offDayEnd, setOffDayEnd] = useState(todayKey);
  const [offDaySelected, setOffDaySelected] = useState(new Set());
  const [offDayNotes, setOffDayNotes] = useState('');
  const [offDaySaving, setOffDaySaving] = useState(false);
  const [offDayQuery, setOffDayQuery] = useState('');
  const [offDaySuggestOpen, setOffDaySuggestOpen] = useState(false);

  const { loading, error, reload } = useLoader(
    () => Promise.all([api.get('/attendance/roster'), api.get('/attendance', { params: { date } })]),
    ([rosterRes, attendanceRes]) => {
      setRoster(rosterRes.data);
      const statuses = {};
      attendanceRes.data.forEach((record) => {
        // The employee is missing on records of a deleted account.
        if (record.employee) statuses[record.employee._id] = record.status;
      });
      setSaved(statuses);
    },
    [date]
  );

  const statusOf = (employeeId) => draft[employeeId] ?? saved[employeeId] ?? '';

  const changes = roster.filter((emp) => emp._id in draft && draft[emp._id] !== (saved[emp._id] ?? ''));

  const openDate = (nextDate) => {
    setPendingDate('');
    setDraft({});
    setSaved({});
    setDate(nextDate);
  };

  const changeDate = (nextDate) => {
    if (nextDate === date) return;
    if (changes.length > 0) setPendingDate(nextDate);
    else openDate(nextDate);
  };

  const setStatus = (employeeId, status) => setDraft((d) => ({ ...d, [employeeId]: status }));

  // Fills in only the people who have no status yet, so a leave or an absence
  // that is already recorded is not overwritten.
  const markRestPresent = () => {
    const unmarked = roster.filter((emp) => !statusOf(emp._id));
    if (unmarked.length === 0) {
      toast.success('Everyone already has a status for this day.');
      return;
    }
    setDraft((d) => ({ ...d, ...Object.fromEntries(unmarked.map((emp) => [emp._id, 'present'])) }));
  };

  const summary = useMemo(() => {
    const counts = Object.fromEntries(Object.keys(ATTENDANCE_STATUS_LABELS).map((status) => [status, 0]));
    roster.forEach((emp) => {
      const status = draft[emp._id] ?? saved[emp._id];
      if (status) counts[status] += 1;
    });
    return counts;
  }, [draft, saved, roster]);

  const query = search.trim().toLowerCase();
  const filteredRoster = useMemo(
    () => (query ? roster.filter((emp) => matchesEmployee(emp, query)) : roster),
    [roster, query]
  );

  const saveAll = async () => {
    setSaving(true);
    try {
      // An empty status removes the record, which puts the day back to "Not marked".
      const entries = changes.map((emp) => ({ employee: emp._id, status: draft[emp._id] }));
      await api.post('/attendance/bulk', { date, entries });
      toast.success(`Attendance saved for ${plural(entries.length, 'employee')}.`);
      setSaved((current) => ({
        ...current,
        ...Object.fromEntries(entries.map((e) => [e.employee, e.status])),
      }));
      setDraft({});
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save attendance.'));
    } finally {
      setSaving(false);
    }
  };

  const toggleOffDayEmployee = (employeeId) => {
    setOffDaySelected((prev) => {
      const next = new Set(prev);
      if (next.has(employeeId)) next.delete(employeeId);
      else next.add(employeeId);
      return next;
    });
  };

  const offDayDates = useMemo(() => dayRange(offDayStart, offDayEnd), [offDayStart, offDayEnd]);

  // Employees still available to add, matching the off-day search box (or the
  // first handful of the roster when the box is empty), for the dropdown.
  const offDaySuggestions = useMemo(() => {
    const q = offDayQuery.trim().toLowerCase();
    const pool = roster.filter((emp) => !offDaySelected.has(emp._id));
    const matches = q ? pool.filter((emp) => matchesEmployee(emp, q)) : pool;
    return matches.slice(0, 8);
  }, [roster, offDaySelected, offDayQuery]);

  const selectedOffDayEmployees = useMemo(
    () =>
      Array.from(offDaySelected)
        .map((id) => roster.find((emp) => emp._id === id))
        .filter(Boolean),
    [offDaySelected, roster]
  );

  const addOffDayEmployee = (employeeId) => {
    setOffDaySelected((prev) => new Set(prev).add(employeeId));
    setOffDayQuery('');
  };

  const saveOffDay = async () => {
    if (offDaySelected.size === 0) {
      toast.error('Select at least one employee.');
      return;
    }
    if (offDayDates.length === 0) {
      toast.error('Choose a valid date range (end date on or after the start date).');
      return;
    }
    setOffDaySaving(true);
    try {
      const entries = Array.from(offDaySelected).map((employeeId) => ({
        employee: employeeId,
        status: 'holiday',
      }));
      await api.post('/attendance/bulk', { dates: offDayDates, entries, notes: offDayNotes });
      toast.success(
        `Off day set for ${plural(entries.length, 'employee')} across ${plural(offDayDates.length, 'day')}.`
      );
      setOffDaySelected(new Set());
      setOffDayNotes('');
      setOffDayOpen(false);
      if (offDayDates.includes(date)) reload();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to set the off day.'));
    } finally {
      setOffDaySaving(false);
    }
  };

  const columns = [
    {
      key: 'employee',
      label: 'Employee',
      variant: 'title',
      render: (emp) => (
        <>
          <div className="dt-main">{emp.name}</div>
          <div className="dt-sub">{emp.email}</div>
        </>
      ),
    },
    { key: 'department', label: 'Department', render: (emp) => emp.department || '—' },
    {
      key: 'status',
      label: 'Status',
      render: (emp) => {
        const status = statusOf(emp._id);
        return (
          <select
            className="field field-sm"
            value={status}
            onChange={(e) => setStatus(emp._id, e.target.value)}
            aria-label={`Attendance status for ${emp.name}`}
            style={{ fontWeight: 600, color: ATTENDANCE_STATUS_COLORS[status] || 'var(--text-secondary)' }}
          >
            <option value="">Not marked</option>
            {Object.entries(ATTENDANCE_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        );
      },
    },
  ];

  return (
    <PageShell
      title="Attendance"
      subtitle="Mark daily attendance for your team."
      actions={
        <div className="attendance-actions">
          <DatePicker
            required
            value={date}
            onChange={(e) => changeDate(e.target.value)}
            className="field page-date"
          />
          <button
            type="button"
            onClick={() => setOffDayOpen((v) => !v)}
            className="btn"
            aria-expanded={offDayOpen}
          >
            {offDayOpen ? 'Close off day panel' : 'Set off day'}
          </button>
          <button type="button" onClick={markRestPresent} disabled={loading} className="btn">
            Mark rest present
          </button>
          <button
            type="button"
            onClick={saveAll}
            disabled={saving || changes.length === 0}
            className="btn btn-primary"
          >
            {saving ? 'Saving…' : changes.length > 0 ? `Save changes (${changes.length})` : 'Save attendance'}
          </button>
        </div>
      }
    >
      {offDayOpen && (
        <div
          className="off-day-panel"
          style={{
            background: 'var(--bg-panel)',
            border: '1px solid var(--border-hairline-soft)',
            borderRadius: 'var(--radius-lg)',
            padding: 18,
            marginBottom: 20,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 14,
            }}
          >
            <div>
              <h2
                style={{
                  margin: '0 0 4px',
                  fontFamily: 'var(--font-display)',
                  fontSize: 15.5,
                  fontWeight: 700,
                }}
              >
                Set off day
              </h2>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Mark a holiday/off day for one or more employees. It syncs immediately to their attendance
                page.
              </p>
            </div>
          </div>

          <div
            className="off-day-fields"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
              gap: 12,
              marginBottom: 14,
            }}
          >
            <label style={offDayLabelStyle}>
              Start date
              <DatePicker
                required
                value={offDayStart}
                onChange={(e) => {
                  const val = e.target.value;
                  setOffDayStart(val);
                  setOffDayEnd((prevEnd) => (prevEnd < val ? val : prevEnd));
                }}
                className="field"
              />
            </label>
            <label style={offDayLabelStyle}>
              End date
              <DatePicker
                required
                value={offDayEnd}
                min={offDayStart}
                onChange={(e) => setOffDayEnd(e.target.value)}
                className="field"
              />
            </label>
            <label style={offDayLabelStyle}>
              Reason / notes (optional)
              <input
                type="text"
                value={offDayNotes}
                onChange={(e) => setOffDayNotes(e.target.value)}
                placeholder="e.g. National holiday"
                className="field"
              />
            </label>
          </div>

          <div style={{ marginBottom: 14 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                Employees{' '}
                {selectedOffDayEmployees.length > 0 ? `(${selectedOffDayEmployees.length} selected)` : ''}
              </span>
              {selectedOffDayEmployees.length > 0 && (
                <button type="button" onClick={() => setOffDaySelected(new Set())} className="btn btn-sm">
                  Clear all
                </button>
              )}
            </div>

            {selectedOffDayEmployees.length > 0 && (
              <div className="off-day-chips">
                {selectedOffDayEmployees.map((emp) => (
                  <span key={emp._id} className="off-day-chip">
                    {emp.name}
                    <button
                      type="button"
                      onClick={() => toggleOffDayEmployee(emp._id)}
                      aria-label={`Remove ${emp.name}`}
                      className="off-day-chip-remove"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="off-day-search">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="off-day-search-icon"
              >
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                value={offDayQuery}
                onChange={(e) => {
                  setOffDayQuery(e.target.value);
                  setOffDaySuggestOpen(true);
                }}
                onFocus={() => setOffDaySuggestOpen(true)}
                onBlur={() => setTimeout(() => setOffDaySuggestOpen(false), 120)}
                placeholder={
                  roster.length === 0
                    ? 'No team members found'
                    : 'Search employees by name, department, or email…'
                }
                disabled={roster.length === 0}
                className="field"
                style={{ width: '100%', paddingLeft: 34 }}
              />

              {offDaySuggestOpen && (
                <div className="off-day-suggestions">
                  {offDaySuggestions.length === 0 && (
                    <div className="off-day-suggestion-empty">
                      {offDayQuery.trim()
                        ? `No employees match "${offDayQuery.trim()}".`
                        : 'All employees have been added.'}
                    </div>
                  )}
                  {offDaySuggestions.map((emp) => (
                    <button
                      type="button"
                      key={emp._id}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => addOffDayEmployee(emp._id)}
                      className="off-day-suggestion-item"
                    >
                      <span className="off-day-suggestion-name">{emp.name}</span>
                      <span className="off-day-suggestion-meta">{emp.department || emp.email || '—'}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div
            className="off-day-footer"
            style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}
          >
            <button type="button" onClick={saveOffDay} disabled={offDaySaving} className="btn btn-primary">
              {offDaySaving ? 'Saving…' : 'Set as off day'}
            </button>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {offDayDates.length > 0
                ? `${offDayDates.length} day${offDayDates.length === 1 ? '' : 's'} · ${offDaySelected.size} employee${
                    offDaySelected.size === 1 ? '' : 's'
                  } selected`
                : 'Pick a valid date range'}
            </span>
          </div>
        </div>
      )}

      <StatGrid
        compact
        items={Object.entries(ATTENDANCE_STATUS_LABELS).map(([key, label]) => ({
          label,
          value: summary[key],
          color: ATTENDANCE_STATUS_COLORS[key],
        }))}
      />

      <div className="toolbar">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by name, department, or email…"
        />
        <span className="toolbar-note">
          {formatDay(date, { weekday: 'long', month: 'short', day: 'numeric' })}
          {query && ` · ${filteredRoster.length} of ${plural(roster.length, 'employee')}`}
        </span>
      </div>

      <DataTable
        columns={columns}
        rows={filteredRoster}
        loading={loading}
        loadingLabel="Loading roster…"
        error={error}
        onRetry={reload}
        minWidth={560}
        emptyLabel={query ? `No employees match "${search.trim()}".` : 'No team members found.'}
      />

      {pendingDate && (
        <ConfirmModal
          title="Discard changes"
          message={`You have unsaved attendance changes for ${formatDay(date)}. Leave this date without saving?`}
          confirmLabel="Discard changes"
          onConfirm={() => openDate(pendingDate)}
          onClose={() => setPendingDate('')}
        />
      )}

      <style>{`
        .attendance-actions {
          display: flex;
          gap: 10px;
          align-items: center;
          flex-wrap: wrap;
        }
        .off-day-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-bottom: 10px;
        }
        .off-day-chip {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: var(--bg-inset);
          border: 1px solid var(--border-hairline);
          border-radius: 999px;
          padding: 5px 6px 5px 12px;
          font-size: 12.5px;
          font-weight: 600;
          color: var(--text-primary);
          max-width: 100%;
        }
        .off-day-chip-remove {
          background: transparent;
          border: none;
          color: var(--text-muted);
          font-size: 15px;
          line-height: 1;
          cursor: pointer;
          padding: 2px 4px;
          border-radius: 999px;
        }
        .off-day-chip-remove:hover {
          color: var(--text-primary);
          background: var(--border-hairline);
        }
        .off-day-search {
          position: relative;
          max-width: 420px;
          width: 100%;
        }
        .off-day-search-icon {
          position: absolute;
          left: 11px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--text-muted);
          pointer-events: none;
        }
        .off-day-suggestions {
          position: absolute;
          left: 0;
          right: 0;
          top: calc(100% + 6px);
          z-index: 6;
          background: var(--bg-panel);
          border: 1px solid var(--border-hairline);
          border-radius: 8px;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
          max-height: 240px;
          overflow-y: auto;
          padding: 4px;
        }
        .off-day-suggestion-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          width: 100%;
          background: transparent;
          border: none;
          border-radius: 6px;
          padding: 9px 10px;
          font-size: 13px;
          color: var(--text-primary);
          text-align: left;
          cursor: pointer;
        }
        .off-day-suggestion-item:hover,
        .off-day-suggestion-item:focus {
          background: var(--bg-inset);
          outline: none;
        }
        .off-day-suggestion-name {
          font-weight: 600;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .off-day-suggestion-meta {
          font-size: 11.5px;
          color: var(--text-muted);
          flex-shrink: 0;
          max-width: 45%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .off-day-suggestion-empty {
          padding: 10px 12px;
          font-size: 12.5px;
          color: var(--text-muted);
        }

        @media (max-width: 640px) {
          .attendance-actions {
            display: grid;
            grid-template-columns: 1fr 1fr;
            width: 100%;
          }
          .attendance-actions .page-date,
          .attendance-actions .btn {
            width: 100%;
            min-width: 0;
          }
          .off-day-panel {
            padding: 14px !important;
          }
          .off-day-footer {
            flex-direction: column;
            align-items: stretch !important;
          }
          .off-day-search {
            max-width: 100%;
          }
        }
      `}</style>
    </PageShell>
  );
}

const offDayLabelStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  fontSize: 11.5,
  fontWeight: 700,
  color: 'var(--text-muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
};
