import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';
import Spinner from './components/Spinner';
import Login from './pages/Login';

// Each page is its own file in the build, so the first visit only downloads what it needs.
const Confidential = lazy(() => import('./pages/Confidential'));
const Overview = lazy(() => import('./pages/Overview'));
const Reports = lazy(() => import('./pages/Reports'));
const Projects = lazy(() => import('./pages/Projects'));
const ProjectDetail = lazy(() => import('./pages/ProjectDetail'));
const Tasks = lazy(() => import('./pages/Tasks'));
const KanbanBoard = lazy(() => import('./pages/KanbanBoard'));
const CalendarView = lazy(() => import('./pages/CalendarView'));
const DeadlineWatch = lazy(() => import('./pages/DeadlineWatch'));
const Notes = lazy(() => import('./pages/Notes'));
const MyAttendance = lazy(() => import('./pages/MyAttendance'));
const Kpi = lazy(() => import('./pages/Kpi'));
const Leads = lazy(() => import('./pages/Leads'));
const Clients = lazy(() => import('./pages/Clients'));
const ClientDetail = lazy(() => import('./pages/ClientDetail'));
const Invoices = lazy(() => import('./pages/Invoices'));
const Expenses = lazy(() => import('./pages/Expenses'));
const Users = lazy(() => import('./pages/Users'));
const Attendance = lazy(() => import('./pages/Attendance'));
const EmployeeStats = lazy(() => import('./pages/EmployeeStats'));
const Payroll = lazy(() => import('./pages/Payroll'));

export default function App() {
  return (
    <Suspense fallback={<Spinner fullpage size="lg" label="Loading" />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/confidential" element={<Confidential />} />

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Overview />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:id" element={<ProjectDetail />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/kanban" element={<KanbanBoard />} />
          <Route path="/calendar" element={<CalendarView />} />
          <Route path="/deadlines" element={<DeadlineWatch />} />
          <Route path="/notes" element={<Notes />} />
          <Route path="/my-attendance" element={<MyAttendance />} />
          <Route path="/kpi" element={<Kpi />} />

          <Route element={<ProtectedRoute allowedRoles={['admin', 'manager']} />}>
            <Route path="/reports" element={<Reports />} />
            <Route path="/leads" element={<Leads />} />
            <Route path="/clients" element={<Clients />} />
            <Route path="/clients/:id" element={<ClientDetail />} />
            <Route path="/attendance" element={<Attendance />} />
            <Route path="/employee-stats" element={<EmployeeStats />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="/invoices" element={<Invoices />} />
            <Route path="/expenses" element={<Expenses />} />
            <Route path="/users" element={<Users />} />
            <Route path="/payroll" element={<Payroll />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
