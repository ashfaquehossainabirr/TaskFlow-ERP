import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import {
  IconChevronsUpDown,
  IconLogOut,
  IconX,
  IconUser,
  IconLock,
  IconEye,
  IconEyeOff,
  IconCheck,
} from './icons/SidebarIcons';

export function getInitials(name) {
  return (name || '?')
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

const roleColor = (role) =>
  role === 'admin' ? 'var(--accent-cyan)' : role === 'manager' ? 'var(--status-hold)' : 'var(--text-muted)';

// How long the "Signing out…" state stays visible before the session ends.
const SIGN_OUT_DELAY_MS = 3000;

const errMsg = (err, fallback) => err?.response?.data?.message || fallback;

/* ------------------------------------------------------------------ */
/* Sidebar trigger card                                                */
/* ------------------------------------------------------------------ */
export default function UserMenu({ collapsed = false }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className={`um-card${open ? ' um-card-active' : ''}`}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-tooltip={user?.name || 'Account'}
      >
        <span className="um-avatar">{getInitials(user?.name)}</span>
        <span className="um-meta">
          <span className="um-name">{user?.name}</span>
          <span className="um-email">{user?.email}</span>
        </span>
        <IconChevronsUpDown size={15} className="um-caret" />
      </button>

      {open && <AccountModal onClose={() => setOpen(false)} />}

      <style>{cardCss}</style>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Account popup                                                       */
/* ------------------------------------------------------------------ */
function AccountModal({ onClose }) {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState('profile');
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !signingOut && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    boxRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, signingOut]);

  // The popup can't be dismissed once sign out has started.
  const handleClose = () => {
    if (!signingOut) onClose();
  };

  const handleSignOut = () => {
    if (signingOut) return;
    setSigningOut(true);
    setTimeout(() => {
      onClose();
      logout();
    }, SIGN_OUT_DELAY_MS);
  };

  return createPortal(
    <div className="um-overlay" onClick={handleClose}>
      <div
        ref={boxRef}
        tabIndex={-1}
        className="um-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="um-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="um-close" onClick={handleClose} disabled={signingOut} aria-label="Close">
          <IconX size={16} />
        </button>

        {/* Header */}
        <div className="um-head">
          <span className="um-avatar um-avatar-lg">{getInitials(user?.name)}</span>
          <div className="um-head-meta">
            <h2 id="um-title" className="um-head-name">
              {user?.name}
            </h2>
            <span className="um-head-email">{user?.email}</span>
            <span className="um-role" style={{ color: roleColor(user?.role), borderColor: roleColor(user?.role) }}>
              {user?.role}
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="um-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'profile'}
            className={`um-tab${tab === 'profile' ? ' um-tab-on' : ''}`}
            onClick={() => setTab('profile')}
          >
            <IconUser size={15} /> Profile
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'password'}
            className={`um-tab${tab === 'password' ? ' um-tab-on' : ''}`}
            onClick={() => setTab('password')}
          >
            <IconLock size={15} /> Password
          </button>
        </div>

        <div className="um-body">{tab === 'profile' ? <ProfileForm /> : <PasswordForm />}</div>

        {/* Sign out */}
        <div className="um-foot">
          {confirmSignOut ? (
            <div className="um-confirm">
              <span>Sign out of TaskFlow?</span>
              <div className="um-confirm-actions">
                <button
                  type="button"
                  className="um-btn um-btn-ghost"
                  onClick={() => setConfirmSignOut(false)}
                  disabled={signingOut}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="um-btn um-btn-danger"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  aria-busy={signingOut}
                >
                  {signingOut && <span className="um-spinner" aria-hidden="true" />}
                  {signingOut ? 'Signing out…' : 'Sign out'}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="um-signout" onClick={() => setConfirmSignOut(true)}>
              <IconLogOut size={16} /> Sign out
            </button>
          )}
        </div>
      </div>
      <style>{modalCss}</style>
    </div>,
    document.body
  );
}

/* ------------------------------------------------------------------ */
/* Profile (name) form                                                 */
/* ------------------------------------------------------------------ */
function ProfileForm() {
  const { user, updateProfile } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [brand, setBrand] = useState('');
  const [savedBrand, setSavedBrand] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!isAdmin) return undefined;
    let active = true;
    api
      .get('/settings/brand')
      .then((res) => {
        if (!active) return;
        setBrand(res.data.brandName);
        setSavedBrand(res.data.brandName);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const trimmed = name.trim();
  const trimmedEmail = email.trim().toLowerCase();
  const trimmedBrand = brand.trim();
  const profileDirty = trimmed !== (user?.name || '') || (isAdmin && trimmedEmail !== (user?.email || ''));
  const brandDirty = isAdmin && savedBrand !== '' && trimmedBrand !== savedBrand;
  const dirty = profileDirty || brandDirty;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!trimmed) return setError('Name cannot be empty.');
    if (isAdmin && !/^\S+@\S+\.\S+$/.test(trimmedEmail)) return setError('Please enter a valid email.');
    if (brandDirty && !trimmedBrand) return setError('Company / brand name cannot be empty.');
    setSaving(true);
    try {
      if (profileDirty) {
        const updated = await updateProfile(trimmed, isAdmin ? trimmedEmail : undefined);
        setName(updated.name);
        setEmail(updated.email);
      }
      if (brandDirty) {
        const res = await api.put('/settings/brand', { brandName: trimmedBrand });
        setBrand(res.data.brandName);
        setSavedBrand(res.data.brandName);
      }
      setSuccess('Profile updated.');
    } catch (err) {
      setError(errMsg(err, 'Could not update your profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      {error && <div className="um-alert um-alert-err">{error}</div>}
      {success && (
        <div className="um-alert um-alert-ok">
          <IconCheck size={14} /> {success}
        </div>
      )}
      <label className="um-field">
        <span className="um-label">Full name</span>
        <input
          className="um-input"
          value={name}
          maxLength={80}
          autoComplete="name"
          onChange={(e) => {
            setName(e.target.value);
            setSuccess('');
          }}
        />
      </label>
      <label className="um-field">
        <span className="um-label">Email</span>
        {isAdmin ? (
          <input
            className="um-input"
            type="email"
            value={email}
            autoComplete="email"
            onChange={(e) => {
              setEmail(e.target.value);
              setSuccess('');
            }}
          />
        ) : (
          <>
            <input className="um-input" value={user?.email || ''} disabled readOnly />
            <span className="um-hint">Contact an admin to change your email.</span>
          </>
        )}
      </label>
      {isAdmin && (
        <label className="um-field">
          <span className="um-label">Company / Brand name</span>
          <input
            className="um-input"
            value={brand}
            maxLength={80}
            placeholder="TaskFlow ERP"
            onChange={(e) => {
              setBrand(e.target.value);
              setSuccess('');
            }}
          />
          <span className="um-hint">Shown as the title on all generated PDF documents.</span>
        </label>
      )}
      <div className="um-actions">
        <button
          type="button"
          className="um-btn um-btn-ghost"
          disabled={!dirty || saving}
          onClick={() => {
            setName(user?.name || '');
            setEmail(user?.email || '');
            setBrand(savedBrand);
          }}
        >
          Reset
        </button>
        <button type="submit" className="um-btn um-btn-primary" disabled={!dirty || saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Password form                                                       */
/* ------------------------------------------------------------------ */
function PasswordInput({ label, value, onChange, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <label className="um-field">
      <span className="um-label">{label}</span>
      <span className="um-input-wrap">
        <input
          className="um-input"
          type={show ? 'text' : 'password'}
          value={value}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="um-eye"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <IconEyeOff size={16} /> : <IconEye size={16} />}
        </button>
      </span>
    </label>
  );
}

function PasswordForm() {
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!current || !next || !confirm) return setError('Please fill in all three fields.');
    if (next.length < 6) return setError('New password must be at least 6 characters.');
    if (next !== confirm) return setError('New passwords do not match.');
    if (next === current) return setError('New password must be different from the current one.');
    setSaving(true);
    try {
      await changePassword(current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      setSuccess('Password updated. Use it next time you sign in.');
    } catch (err) {
      setError(errMsg(err, 'Could not update your password.'));
    } finally {
      setSaving(false);
    }
  };

  const mismatch = confirm && next !== confirm;

  return (
    <form onSubmit={submit} noValidate>
      {error && <div className="um-alert um-alert-err">{error}</div>}
      {success && (
        <div className="um-alert um-alert-ok">
          <IconCheck size={14} /> {success}
        </div>
      )}
      <PasswordInput label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" />
      <PasswordInput label="New password" value={next} onChange={setNext} autoComplete="new-password" />
      <PasswordInput label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
      <span className={`um-hint${mismatch ? ' um-hint-err' : ''}`} style={{ display: 'block', marginTop: -6 }}>
        {mismatch ? 'Passwords do not match.' : 'At least 6 characters.'}
      </span>
      <div className="um-actions">
        <button type="submit" className="um-btn um-btn-primary" disabled={saving}>
          {saving ? 'Updating…' : 'Update password'}
        </button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */
const avatarCss = `
  .um-avatar {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(135deg, var(--accent-cyan), var(--status-progress));
    color: var(--text-on-accent);
    font-family: var(--font-mono);
    font-weight: 700;
    font-size: 12.5px;
    letter-spacing: 0.02em;
  }
`;

const cardCss = `
  ${avatarCss}
  .um-card {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px;
    border-radius: 12px;
    background: var(--bg-inset);
    border: 1px solid var(--border-hairline);
    color: inherit;
    text-align: left;
    cursor: pointer;
    font-family: inherit;
    transition: border-color 0.15s ease, background 0.15s ease;
  }
  .um-card:hover,
  .um-card-active {
    background: var(--bg-panel-raised);
    border-color: var(--accent-cyan-dim);
  }
  .um-card:focus-visible {
    outline: none;
    box-shadow: 0 0 0 2px var(--accent-cyan);
  }
  .um-meta {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    flex: 1;
  }
  .um-name {
    font-size: 13.5px;
    font-weight: 700;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .um-email {
    font-size: 12px;
    color: var(--text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .um-caret {
    flex-shrink: 0;
    color: var(--text-muted);
  }
  .sidebar-collapsed .um-card {
    justify-content: center;
    padding: 6px;
    background: transparent;
    border-color: transparent;
  }
  .sidebar-collapsed .um-card:hover {
    background: var(--bg-panel-raised);
    border-color: var(--border-hairline);
  }
  .sidebar-collapsed .um-meta,
  .sidebar-collapsed .um-caret {
    display: none;
  }
  @media (max-width: 900px) {
    .sidebar-collapsed .um-card {
      justify-content: flex-start;
      padding: 10px;
      background: var(--bg-inset);
      border-color: var(--border-hairline);
    }
    .sidebar-collapsed .um-meta { display: flex; }
    .sidebar-collapsed .um-caret { display: inline; }
  }
`;

const modalCss = `
  ${avatarCss}
  @keyframes um-fade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes um-pop { from { opacity: 0; transform: translateY(14px) scale(0.97); } to { opacity: 1; transform: none; } }

  .um-overlay {
    position: fixed;
    inset: 0;
    z-index: 1000;
    background: var(--overlay-scrim);
    backdrop-filter: blur(3px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    animation: um-fade 0.2s ease both;
  }
  .um-box {
    position: relative;
    width: 100%;
    max-width: 440px;
    max-height: 90vh;
    max-height: 90dvh;
    overflow-y: auto;
    background: var(--bg-panel);
    border: 1px solid var(--border-hairline);
    border-radius: 16px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.5);
    outline: none;
    animation: um-pop 0.26s cubic-bezier(0.2, 0.7, 0.3, 1) both;
  }
  .um-close {
    position: absolute;
    top: 14px;
    right: 14px;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }
  .um-close:hover { color: var(--text-primary); background: var(--bg-panel-raised); border-color: var(--border-hairline); }

  .um-head {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 24px 56px 20px 24px;
    border-bottom: 1px solid var(--border-hairline-soft);
  }
  .um-avatar-lg { width: 56px; height: 56px; font-size: 18px; }
  .um-head-meta { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; min-width: 0; }
  .um-head-name {
    margin: 0;
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 700;
    color: var(--text-primary);
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .um-head-email {
    font-size: 13px;
    color: var(--text-secondary);
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .um-role {
    margin-top: 4px;
    font-family: var(--font-mono);
    font-size: 10.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    padding: 2px 8px;
    border: 1px solid;
    border-radius: 999px;
    opacity: 0.9;
  }

  .um-tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
    margin: 18px 24px 0;
    padding: 4px;
    background: var(--bg-inset);
    border: 1px solid var(--border-hairline-soft);
    border-radius: 10px;
  }
  .um-tab {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    padding: 8px 10px;
    border-radius: 7px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-secondary);
    font-family: inherit;
    font-size: 13.5px;
    font-weight: 600;
    cursor: pointer;
  }
  .um-tab:hover { color: var(--text-primary); }
  .um-tab-on {
    background: var(--bg-panel-raised);
    border-color: var(--border-hairline);
    color: var(--text-primary);
  }

  .um-body { padding: 20px 24px 4px; }
  .um-field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 14px; }
  .um-label { font-size: 12.5px; font-weight: 600; color: var(--text-secondary); }
  .um-input-wrap { position: relative; display: block; }
  .um-input {
    width: 100%;
    background: var(--bg-inset);
    border: 1px solid var(--border-hairline);
    border-radius: 8px;
    padding: 10px 12px;
    font-size: 14px;
    font-family: inherit;
    color: var(--text-primary);
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }
  .um-input-wrap .um-input { padding-right: 42px; }
  .um-input:focus { outline: none; border-color: var(--accent-cyan); box-shadow: 0 0 0 3px var(--accent-cyan-dim); }
  .um-input:disabled { opacity: 0.6; cursor: not-allowed; }
  .um-eye {
    position: absolute;
    top: 50%;
    right: 6px;
    transform: translateY(-50%);
    width: 30px;
    height: 30px;
    border: none;
    background: transparent;
    color: var(--text-muted);
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }
  .um-eye:hover { color: var(--text-primary); }
  .um-hint { font-size: 11.5px; color: var(--text-muted); }
  .um-hint-err { color: var(--text-error); }

  .um-alert {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 10px 12px;
    border-radius: 8px;
    font-size: 13px;
    margin-bottom: 14px;
  }
  .um-alert-err { background: rgba(239, 100, 97, 0.1); border: 1px solid rgba(239, 100, 97, 0.35); color: var(--text-error); }
  .um-alert-ok { background: rgba(62, 207, 142, 0.1); border: 1px solid rgba(62, 207, 142, 0.35); color: var(--status-delivered); }

  .um-actions { display: flex; justify-content: flex-end; gap: 10px; margin: 18px 0 16px; }
  .um-btn {
    border-radius: 8px;
    padding: 9px 16px;
    font-family: inherit;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
    border: 1px solid transparent;
    transition: opacity 0.15s ease, background 0.15s ease;
  }
  .um-btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .um-btn-primary { background: var(--accent-cyan); color: var(--text-on-accent); }
  .um-btn-primary:not(:disabled):hover { opacity: 0.9; }
  .um-btn-ghost { background: transparent; color: var(--text-secondary); border-color: var(--border-hairline); font-weight: 600; }
  .um-btn-ghost:not(:disabled):hover { color: var(--text-primary); background: var(--bg-panel-raised); }
  .um-btn-danger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    background: var(--status-cancelled);
    color: #fff;
  }
  .um-btn-danger:not(:disabled):hover { opacity: 0.9; }
  .um-btn-danger:disabled { opacity: 0.85; cursor: progress; }
  .um-spinner {
    width: 14px;
    height: 14px;
    border: 2px solid rgba(255, 255, 255, 0.4);
    border-top-color: #fff;
    border-radius: 50%;
    flex-shrink: 0;
    animation: um-spin 0.7s linear infinite;
  }
  @keyframes um-spin { to { transform: rotate(360deg); } }

  .um-foot {
    padding: 16px 24px 22px;
    border-top: 1px solid var(--border-hairline-soft);
  }
  .um-signout {
    width: 100%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 11px 14px;
    border-radius: 10px;
    background: rgba(239, 100, 97, 0.08);
    border: 1px solid rgba(239, 100, 97, 0.35);
    color: var(--status-cancelled);
    font-family: inherit;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s ease;
  }
  .um-signout:hover { background: rgba(239, 100, 97, 0.16); }
  .um-confirm {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    font-size: 13.5px;
    font-weight: 600;
    color: var(--text-primary);
  }
  .um-confirm-actions { display: flex; gap: 8px; }

  /* Tablet */
  @media (max-width: 900px) {
    .um-box { max-width: 460px; }
  }

  /* Tablet & mobile: vertically centered */
  @media (max-width: 900px) {
    .um-overlay { align-items: center; justify-content: center; padding: 24px; }
  }
  @media (max-width: 640px) {
    .um-overlay { padding: 16px; }
    .um-box {
      max-width: 100%;
      max-height: calc(100dvh - 32px);
      border-radius: 16px;
    }
    .um-close { top: 12px; right: 12px; }
    .um-head { padding: 16px 52px 16px 18px; gap: 12px; }
    .um-avatar-lg { width: 48px; height: 48px; font-size: 16px; }
    .um-tabs { margin: 16px 18px 0; }
    .um-body { padding: 18px 18px 4px; }
    .um-input { font-size: 16px; } /* prevents iOS zoom on focus */
    .um-actions { flex-direction: column-reverse; }
    .um-actions .um-btn { width: 100%; padding: 11px 16px; }
    .um-foot { padding: 14px 18px 18px; }
    .um-confirm { flex-direction: column; align-items: stretch; text-align: center; }
    .um-confirm-actions .um-btn { flex: 1; padding: 11px 16px; }
  }


  @media (prefers-reduced-motion: reduce) {
    .um-overlay, .um-box { animation-duration: 0.001ms !important; }
  }
`;
