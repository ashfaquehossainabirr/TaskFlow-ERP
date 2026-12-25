import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageShell from '../components/PageShell';
import ProjectFormModal from '../components/ProjectFormModal';
import ConfirmModal from '../components/ConfirmModal';
import SearchInput from '../components/SearchInput';
import { ProjectStatusBadge } from '../components/ProjectStatusBadge';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import useLoader from '../hooks/useLoader';
import Spinner from '../components/Spinner';
import { formatDay } from '../utils/date';
import { toast } from '../utils/toast';

export default function Projects() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user.role === 'admin';
  const [projects, setProjects] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [search, setSearch] = useState('');
  const [confirmDeleteProject, setConfirmDeleteProject] = useState(null);

  const query = search.trim();

  const { loading, error, reload } = useLoader(
    () => api.get('/projects', { params: query ? { search: query } : {} }),
    (res) => setProjects(res.data),
    [query]
  );

  const openForm = (project = null) => {
    setEditingProject(project);
    setShowForm(true);
  };

  const handleSubmit = async (form, projectId) => {
    if (projectId) {
      await api.put(`/projects/${projectId}`, form);
    } else {
      await api.post('/projects', form);
    }
  };

  const performDelete = async () => {
    await api.delete(`/projects/${confirmDeleteProject._id}`);
    toast.success(`"${confirmDeleteProject.name}" was deleted.`);
    setConfirmDeleteProject(null);
    reload();
  };

  return (
    <PageShell
      title="Projects"
      subtitle="Every project and its milestones, in one place."
      actions={
        isAdmin && (
          <button type="button" className="btn btn-primary" onClick={() => openForm()}>
            + New project
          </button>
        )
      }
    >
      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search projects by name…" />
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
          <button type="button" className="btn btn-sm" onClick={reload}>
            Try again
          </button>
        </div>
      )}

      {loading && projects.length === 0 && (
        <div style={{ padding: '48px 0' }}>
          <Spinner label="Loading projects…" />
        </div>
      )}

      {!loading && !error && projects.length === 0 && (
        <div className="empty-state">
          {query
            ? `No projects match "${query}".`
            : `No projects yet.${isAdmin ? ' Create one to start assigning tasks.' : ''}`}
        </div>
      )}

      {projects.length > 0 && (
        <div className="card-grid" aria-busy={loading}>
          {projects.map((p) => (
            <div key={p._id} onClick={() => navigate(`/projects/${p._id}`)} className="project-card">
              <div className="project-card-head">
                <Link
                  to={`/projects/${p._id}`}
                  className="project-card-title"
                  onClick={(e) => e.stopPropagation()}
                >
                  {p.name}
                </Link>
                <ProjectStatusBadge status={p.status} />
              </div>

              {p.description && <p className="project-card-text">{p.description}</p>}

              <div className="project-card-meta">
                <span className="mono">
                  {p.milestones?.length || 0} milestone{p.milestones?.length === 1 ? '' : 's'}
                </span>
                {p.targetEndDate && <span>Due {formatDay(p.targetEndDate)}</span>}
                {p.client && <span>{p.client}</span>}
              </div>

              {isAdmin && (
                <div className="btn-row" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="btn btn-sm" onClick={() => openForm(p)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => setConfirmDeleteProject(p)}
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <ProjectFormModal
          project={editingProject}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            toast.success(editingProject ? 'Project updated.' : 'Project created.');
            reload();
          }}
          onSubmit={handleSubmit}
        />
      )}

      {confirmDeleteProject && (
        <ConfirmModal
          title="Delete project"
          message={`Delete "${confirmDeleteProject.name}"? This cannot be undone.`}
          confirmLabel="Delete project"
          onConfirm={performDelete}
          onClose={() => setConfirmDeleteProject(null)}
        />
      )}
    </PageShell>
  );
}
