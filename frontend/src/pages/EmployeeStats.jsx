import { useMemo, useState } from 'react';
import PageShell from '../components/PageShell';
import EmployeeStatCard from '../components/EmployeeStatCard';
import EmployeeTasksModal from '../components/EmployeeTasksModal';
import Spinner from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import useLoader from '../hooks/useLoader';
import SearchInput from '../components/SearchInput';

export default function EmployeeStats() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [employees, setEmployees] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [search, setSearch] = useState('');

  const { loading, error, reload } = useLoader(
    () => api.get('/tasks/stats/by-employee'),
    (res) => setEmployees(res.data),
    []
  );

  const filteredEmployees = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return employees;
    return employees.filter((emp) => {
      return (
        emp.name?.toLowerCase().includes(term) ||
        emp.email?.toLowerCase().includes(term) ||
        emp.department?.toLowerCase().includes(term)
      );
    });
  }, [employees, search]);

  return (
    <PageShell
      title={isAdmin ? 'Employee Stats' : 'My Team'}
      subtitle={
        isAdmin
          ? 'Task load and status breakdown for every employee.'
          : 'Task load and status breakdown for your team.'
      }
    >
      {!loading && !error && employees.length > 0 && (
        <div className="toolbar">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by name, email, or department…"
          />
        </div>
      )}

      {loading && (
        <div style={{ padding: '48px 0' }}>
          <Spinner label="Loading team stats…" />
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
          <button type="button" className="btn btn-sm" onClick={reload}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && employees.length === 0 && (
        <div className="empty-state">
          {isAdmin
            ? 'No employee accounts yet. Create one from Team & Access.'
            : 'No employees report to you yet.'}
        </div>
      )}

      {!loading && !error && employees.length > 0 && filteredEmployees.length === 0 && (
        <div className="empty-state">No employees match your search.</div>
      )}

      {!loading && !error && filteredEmployees.length > 0 && (
        <div className="card-grid">
          {filteredEmployees.map((emp) => (
            <EmployeeStatCard key={emp._id} employee={emp} onClick={() => setSelectedEmployee(emp)} />
          ))}
        </div>
      )}

      {selectedEmployee && (
        <EmployeeTasksModal employee={selectedEmployee} onClose={() => setSelectedEmployee(null)} />
      )}
    </PageShell>
  );
}
