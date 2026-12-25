import { useMemo, useState } from 'react';
import PageShell from '../components/PageShell';
import ExpenseFormModal from '../components/ExpenseFormModal';
import ConfirmModal from '../components/ConfirmModal';
import DataTable from '../components/DataTable';
import SearchInput from '../components/SearchInput';
import StatGrid from '../components/StatGrid';
import api from '../api/axios';
import useLoader from '../hooks/useLoader';
import { exactBDT } from '../utils/currency';
import { formatDay } from '../utils/date';
import { toast } from '../utils/toast';
import { EXPENSE_CATEGORY_LABELS, PAYMENT_METHOD_LABELS } from '../erp/badges';

export default function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [stats, setStats] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const { loading, error, reload } = useLoader(
    () =>
      Promise.all([
        api.get('/expenses', { params: categoryFilter ? { category: categoryFilter } : {} }),
        api.get('/expenses/stats'),
      ]),
    ([expRes, statsRes]) => {
      setExpenses(expRes.data);
      setStats(statsRes.data);
    },
    [categoryFilter]
  );

  const openForm = (expense = null) => {
    setEditingExpense(expense);
    setShowForm(true);
  };

  const handleSubmit = async (form, id) => {
    if (id) {
      await api.put(`/expenses/${id}`, form);
    } else {
      await api.post('/expenses', form);
    }
  };

  const performDelete = async () => {
    await api.delete(`/expenses/${confirmDelete._id}`);
    toast.success(`"${confirmDelete.title}" was deleted.`);
    setConfirmDelete(null);
    reload();
  };

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return expenses;
    return expenses.filter((e) =>
      [e.title, e.vendor, EXPENSE_CATEGORY_LABELS[e.category]].some((text) => (text || '').toLowerCase().includes(q))
    );
  }, [expenses, search]);

  const total = useMemo(() => filteredExpenses.reduce((sum, e) => sum + e.amount, 0), [filteredExpenses]);
  const isFiltered = Boolean(search.trim() || categoryFilter);

  const columns = [
    { key: 'title', label: 'Title', variant: 'title', render: (e) => <span className="dt-main">{e.title}</span> },
    { key: 'category', label: 'Category', render: (e) => EXPENSE_CATEGORY_LABELS[e.category] },
    { key: 'vendor', label: 'Vendor', render: (e) => e.vendor || '—' },
    { key: 'payment', label: 'Payment', render: (e) => PAYMENT_METHOD_LABELS[e.paymentMethod] },
    { key: 'date', label: 'Date', nowrap: true, render: (e) => formatDay(e.date) },
    { key: 'amount', label: 'Amount', mono: true, render: (e) => exactBDT(e.amount) },
    {
      key: 'actions',
      variant: 'actions',
      render: (e) => (
        <div className="btn-row">
          <button type="button" className="btn btn-sm" onClick={() => openForm(e)}>
            Edit
          </button>
          <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(e)}>
            Delete
          </button>
        </div>
      ),
    },
  ];

  let emptyLabel = 'No expenses recorded yet.';
  if (search.trim()) emptyLabel = `No expenses match "${search}".`;
  else if (categoryFilter) emptyLabel = `No expenses in ${EXPENSE_CATEGORY_LABELS[categoryFilter]}.`;

  return (
    <PageShell
      title="Expenses"
      subtitle="Company spending: subscriptions, contractors, and overhead."
      actions={
        <button type="button" className="btn btn-primary" onClick={() => openForm()}>
          + New expense
        </button>
      }
    >
      <StatGrid
        items={[
          { label: 'This month', value: exactBDT(stats?.thisMonthTotal) },
          { label: isFiltered ? 'Filtered total' : 'All-time total', value: exactBDT(total) },
          { label: isFiltered ? 'Matching entries' : 'Entries', value: filteredExpenses.length },
        ]}
      />

      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by title, vendor, or category…" />
        <select
          className="field"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
        >
          <option value="">All categories</option>
          {Object.entries(EXPENSE_CATEGORY_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>

      <DataTable
        columns={columns}
        rows={filteredExpenses}
        loading={loading}
        loadingLabel="Loading expenses…"
        error={error}
        onRetry={reload}
        minWidth={820}
        emptyLabel={emptyLabel}
      />

      {showForm && (
        <ExpenseFormModal
          expense={editingExpense}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            toast.success(editingExpense ? 'Expense updated.' : 'Expense added.');
            reload();
          }}
          onSubmit={handleSubmit}
        />
      )}

      {confirmDelete && (
        <ConfirmModal
          title="Delete expense"
          message={`Delete "${confirmDelete.title}"? This cannot be undone.`}
          confirmLabel="Delete expense"
          onConfirm={performDelete}
          onClose={() => setConfirmDelete(null)}
        />
      )}
    </PageShell>
  );
}
