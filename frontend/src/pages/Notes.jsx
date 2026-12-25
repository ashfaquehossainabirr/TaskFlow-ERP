import { useState } from 'react';
import PageShell from '../components/PageShell';
import NoteModal, { NOTE_COLORS } from '../components/NoteModal';
import api from '../api/axios';
import useLoader from '../hooks/useLoader';
import SearchInput from '../components/SearchInput';
import { formatTimestamp } from '../utils/date';
import { toast } from '../utils/toast';
import Spinner from '../components/Spinner';

const colorSwatch = (color) => NOTE_COLORS.find((c) => c.value === color)?.swatch || NOTE_COLORS[0].swatch;

export default function Notes() {
  const [notes, setNotes] = useState([]);
  const [search, setSearch] = useState('');
  const [activeNote, setActiveNote] = useState(null);
  const [showModal, setShowModal] = useState(false);

  const query = search.trim();

  const { loading, error, reload } = useLoader(
    () => api.get('/notes', { params: query ? { search: query } : {} }),
    (res) => setNotes(res.data),
    [query]
  );

  const openNew = () => {
    setActiveNote(null);
    setShowModal(true);
  };

  const openNote = (note) => {
    setActiveNote(note);
    setShowModal(true);
  };

  const handleSaved = (saved) => {
    setNotes((list) => {
      const exists = list.some((n) => n._id === saved._id);
      const next = exists ? list.map((n) => (n._id === saved._id ? saved : n)) : [saved, ...list];
      return next.sort((a, b) => b.pinned - a.pinned || new Date(b.updatedAt) - new Date(a.updatedAt));
    });
    setShowModal(false);
    toast.success('Note saved.');
  };

  const handleDeleted = (id) => {
    setNotes((list) => list.filter((n) => n._id !== id));
    setShowModal(false);
    toast.success('Note deleted.');
  };

  return (
    <PageShell
      title="My Notes"
      subtitle="Private notes that only you can see."
      actions={
        <button type="button" className="btn btn-primary" onClick={openNew}>
          + New note
        </button>
      }
    >
      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search your notes…" />
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
          <button type="button" className="btn btn-sm" onClick={reload}>
            Try again
          </button>
        </div>
      )}

      {loading && notes.length === 0 && (
        <div style={{ padding: '48px 0' }}>
          <Spinner label="Loading notes…" />
        </div>
      )}

      {!loading && !error && notes.length === 0 && (
        <div className="empty-state">
          {query ? `No notes match "${query}".` : 'No notes yet. Create one to jot something down.'}
        </div>
      )}

      {notes.length > 0 && (
        <div className="card-grid" aria-busy={loading}>
          {notes.map((n) => (
            <button type="button" key={n._id} onClick={() => openNote(n)} className="project-card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 10,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    minWidth: 0,
                  }}
                >
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      background: colorSwatch(n.color),
                      flexShrink: 0,
                    }}
                  />
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: 15,
                      color: 'var(--text-primary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      minWidth: 0,
                    }}
                  >
                    {n.title}
                  </div>
                </div>
                {n.pinned && (
                  <span
                    className="mono"
                    style={{
                      fontSize: 10.5,
                      color: 'var(--accent-cyan)',
                      flexShrink: 0,
                    }}
                  >
                    PINNED
                  </span>
                )}
              </div>

              {n.content && (
                <p
                  style={{
                    fontSize: 12.5,
                    color: 'var(--text-secondary)',
                    margin: 0,
                    overflow: 'hidden',
                    display: '-webkit-box',
                    WebkitLineClamp: 4,
                    WebkitBoxOrient: 'vertical',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {n.content}
                </p>
              )}

              <div
                style={{
                  marginTop: 'auto',
                  paddingTop: 10,
                  borderTop: '1px solid var(--border-hairline-soft)',
                  fontSize: 11.5,
                  color: 'var(--text-muted)',
                }}
              >
                Updated {formatTimestamp(n.updatedAt, { month: 'short', day: 'numeric' })}
              </div>
            </button>
          ))}
        </div>
      )}

      {showModal && (
        <NoteModal
          note={activeNote}
          onClose={() => setShowModal(false)}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
        />
      )}
    </PageShell>
  );
}
