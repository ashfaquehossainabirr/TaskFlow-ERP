import { NavLink, useLocation } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import ActiveTimerBar from './ActiveTimerBar';
import ThemeToggle from './ThemeToggle';
import UserMenu from './UserMenu';
import { canManageTasks } from '../utils/roles';
import {
  IconDashboard,
  IconFolder,
  IconCheckSquare,
  IconColumns,
  IconCalendar,
  IconCalendarCheck,
  IconAlarm,
  IconNotebook,
  IconUsers,
  IconBarChart,
  IconPieChart,
  IconChevronLeft,
  IconX,
  IconTarget,
  IconBriefcase,
  IconReceipt,
  IconWallet,
  IconClipboardCheck,
  IconBanknote,
  IconTrophy,
} from './icons/SidebarIcons';

const COLLAPSE_KEY = 'tf-sidebar-collapsed';

const linkStyle = ({ isActive }) => ({
  color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
  background: isActive ? 'var(--bg-panel-raised)' : 'transparent',
  border: isActive ? '1px solid var(--border-hairline)' : '1px solid transparent',
});

export default function Sidebar({ isOpen, onClose }) {
  const { user } = useAuth();
  const location = useLocation();
  const navRef = useRef(null);
  const isAdmin = user?.role === 'admin';
  const isManager = canManageTasks(user?.role);
  const [animated, setAnimated] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    onClose && onClose();
  }, [location.pathname, onClose]);

  // Escape closes the slide-in menu on small screens.
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  // Bring the current page's link into view when the menu is longer than the screen.
  useEffect(() => {
    navRef.current?.querySelector('.nav-link.active')?.scrollIntoView({ block: 'nearest' });
  }, [location.pathname, isOpen]);

  const kpiLink = { to: '/kpi', label: 'KPI & Bonus', Icon: IconTrophy };
  // Links are grouped by the job they belong to; empty groups are not shown.
  const navSections = [
    {
      items: [
        { to: '/', end: true, label: 'Overview', Icon: IconDashboard },
        isManager && { to: '/reports', label: 'Analysis Reports', Icon: IconPieChart },
      ],
    },
    {
      heading: 'Work',
      items: [
        { to: '/projects', label: 'Projects', Icon: IconFolder },
        { to: '/tasks', label: isManager ? 'All Tasks' : 'My Tasks', Icon: IconCheckSquare },
        { to: '/kanban', label: 'Kanban Board', Icon: IconColumns },
        { to: '/calendar', label: 'Calendar', Icon: IconCalendar },
        { to: '/deadlines', label: 'Deadline Watch', Icon: IconAlarm },
      ],
    },
    {
      heading: 'CRM',
      items: [
        isManager && { to: '/leads', label: 'Leads', Icon: IconTarget },
        isManager && { to: '/clients', label: 'Clients', Icon: IconBriefcase },
      ],
    },
    {
      heading: 'Finance',
      items: [
        isAdmin && { to: '/invoices', label: 'Invoices', Icon: IconReceipt },
        isAdmin && { to: '/expenses', label: 'Expenses', Icon: IconWallet },
        isAdmin && { to: '/payroll', label: 'Payroll', Icon: IconBanknote },
      ],
    },
    {
      heading: 'Team',
      items: [
        isAdmin && { to: '/users', label: 'Team & Access', Icon: IconUsers },
        isManager && { to: '/attendance', label: 'Team Attendance', Icon: IconClipboardCheck },
        isManager && { to: '/employee-stats', label: isAdmin ? 'Employee Stats' : 'My Team', Icon: IconBarChart },
        isManager && kpiLink,
      ],
    },
    {
      heading: 'Personal',
      items: [
        { to: '/my-attendance', label: 'My Attendance', Icon: IconCalendarCheck },
        !isManager && kpiLink,
        { to: '/notes', label: 'My Notes', Icon: IconNotebook },
      ],
    },
  ]
    .map((section) => ({ ...section, items: section.items.filter(Boolean) }))
    .filter((section) => section.items.length > 0);

  return (
    <>
      {isOpen && <div className="sidebar-overlay" onClick={onClose} />}

      <aside className={`sidebar${isOpen ? ' sidebar-open' : ''}${collapsed ? ' sidebar-collapsed' : ''}${
          animated ? ' sidebar-animated' : ''
        }`}>
        <div className="sidebar-head">
          <div className="sidebar-brand">
            <div className="sidebar-logo">T</div>
            <span className="sidebar-brand-name">
              TaskFlow
              <span className="sidebar-brand-suffix">ERP</span>
            </span>
          </div>
          <button
            type="button"
            className="sidebar-collapse-toggle"
            onClick={() => {
              setAnimated(true);
              setCollapsed((c) => !c);
            }}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            data-tooltip={collapsed ? 'Expand' : 'Collapse'}
          >
            <IconChevronLeft
              size={13}
              style={{ transform: collapsed ? 'rotate(180deg)' : 'none', transition: 'transform 0.25s ease' }}
            />
          </button>
          <button className="sidebar-close-btn" onClick={onClose} aria-label="Close menu">
            <IconX size={17} />
          </button>
        </div>

        <nav className="sidebar-nav" ref={navRef} aria-label="Main menu">
          {navSections.map((section, idx) => (
            <div className="nav-section" key={section.heading || `main-${idx}`}>
              {section.heading && <div className="nav-section-heading">{section.heading}</div>}
              {section.items.map(({ to, end, label, Icon }) => (
                <NavLink key={to} to={to} end={end} style={linkStyle} className="nav-link" data-tooltip={label}>
                  <span className="nav-icon">
                    <Icon size={18} />
                  </span>
                  <span className="nav-label">{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="footer-extras">
            <ActiveTimerBar />
            <div style={{ marginBottom: 10 }}>
              <ThemeToggle compact={collapsed} />
            </div>
          </div>

          <UserMenu collapsed={collapsed} />
        </div>
      </aside>


      <style>{`
        .sidebar {
          --sidebar-w: 232px;
          --sidebar-w-collapsed: 76px;
          width: var(--sidebar-w);
          flex-shrink: 0;
          background: var(--bg-panel);
          border-right: 1px solid var(--border-hairline-soft);
          box-shadow: 3px 0 18px rgba(0, 0, 0, 0.1);
          display: flex;
          flex-direction: column;
          padding: 20px 14px;
          height: 100vh;
          height: 100dvh;
          position: sticky;
          top: 0;
          overflow: visible;
        }
        /* Added on the first toggle, so the menu does not grow into place on page load. */
        @media (min-width: 901px) {
          .sidebar-animated { transition: width 0.22s ease; }
        }
        .sidebar.sidebar-collapsed {
          width: var(--sidebar-w-collapsed);
        }

        /* --- collapse toggle: sits in the header, right-aligned when expanded, stacked below the logo when collapsed --- */
        .sidebar-collapse-toggle {
          flex-shrink: 0;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: var(--bg-inset);
          border: 1px solid var(--border-hairline);
          color: var(--text-secondary);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0;
          transition: color 0.15s ease, border-color 0.15s ease, background 0.15s ease, transform 0.15s ease;
        }
        .sidebar-collapse-toggle:hover {
          color: var(--accent-cyan);
          border-color: var(--accent-cyan-dim);
          background: var(--bg-panel-raised);
          transform: scale(1.08);
        }
        .sidebar-collapse-toggle:active {
          transform: scale(0.96);
        }
        .sidebar-collapse-toggle:focus-visible {
          box-shadow: 0 0 0 2px var(--accent-cyan);
        }

        /* --- header / brand --- */
        .sidebar-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 4px 8px 20px;
          flex-shrink: 0;
        }
        .sidebar-brand {
          display: flex;
          align-items: center;
          gap: 9px;
          min-width: 0;
        }
        .sidebar-logo {
          width: 26px;
          height: 26px;
          border-radius: 7px;
          flex-shrink: 0;
          background: linear-gradient(135deg, var(--accent-cyan), var(--status-progress));
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: var(--font-mono);
          font-weight: 700;
          font-size: 13px;
          color: var(--text-on-accent);
        }
        .sidebar-brand-name {
          position: relative;
          display: inline-block;
          font-family: var(--font-display);
          font-weight: 700;
          font-size: 17px;
          letter-spacing: -0.01em;
          white-space: nowrap;
          overflow: visible;
        }
        .sidebar-brand-suffix {
          position: absolute;
          top: 0px;
          right: -22px;
          font-family: var(--font-mono);
          font-weight: 700;
          font-size: 9px;
          letter-spacing: 0.04em;
          color: var(--text-secondary);
          line-height: 1;
        }
        .sidebar-collapsed .sidebar-head {
          flex-direction: column;
          justify-content: center;
          align-items: center;
          gap: 12px;
          padding: 4px 0 18px;
        }
        .sidebar-collapsed .sidebar-brand-name {
          display: none;
        }

        /* --- nav --- */
        .sidebar-nav {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
          overflow-x: hidden;
          display: flex;
          flex-direction: column;
          gap: 3px;
          padding-right: 2px;
          scrollbar-width: thin;
          scrollbar-color: var(--border-hairline) transparent;
        }
        .sidebar-nav::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .sidebar-nav::-webkit-scrollbar-track {
          background: transparent;
        }
        .sidebar-nav::-webkit-scrollbar-thumb {
          background: var(--border-hairline);
          border-radius: 10px;
        }
        .sidebar-nav::-webkit-scrollbar-thumb:hover {
          background: var(--text-muted);
        }
        .nav-section {
          display: flex;
          flex-direction: column;
          gap: 3px;
        }
        .nav-section + .nav-section {
          margin-top: 12px;
        }
        .sidebar-collapsed .nav-section + .nav-section {
          margin-top: 8px;
          padding-top: 8px;
          border-top: 1px solid var(--border-hairline-soft);
        }
        .nav-section-heading {
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--text-muted);
          padding: 2px 12px 4px;
        }
        .nav-link {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px 12px;
          border-radius: 8px;
          font-size: 14px;
          font-weight: 500;
          white-space: nowrap;
        }
        .nav-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .nav-label {
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .sidebar-collapsed .nav-link {
          justify-content: center;
          padding: 10px;
        }
        .sidebar-collapsed .nav-label,
        .sidebar-collapsed .nav-section-heading {
          display: none;
        }

        /* --- footer --- */
        .sidebar-footer {
          margin-top: auto;
          padding-top: 16px;
          border-top: 1px solid var(--border-hairline-soft);
          flex-shrink: 0;
        }
        .sidebar-collapsed .footer-extras {
          display: none;
        }
        /* --- tooltips shown only while collapsed --- */
        .sidebar-collapsed [data-tooltip] {
          position: relative;
        }
        .sidebar-collapsed [data-tooltip]::after {
          content: attr(data-tooltip);
          position: absolute;
          left: calc(100% + 12px);
          top: 50%;
          transform: translateY(-50%) translateX(-6px);
          background: var(--bg-panel-raised);
          color: var(--text-primary);
          border: 1px solid var(--border-hairline);
          padding: 6px 10px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.15s ease, transform 0.15s ease;
          z-index: 260;
          box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
        }
        .sidebar-collapsed [data-tooltip]:hover::after,
        .sidebar-collapsed [data-tooltip]:focus-visible::after {
          opacity: 1;
          transform: translateY(-50%) translateX(0);
        }

        /* --- mobile / off-canvas overlay --- */
        .sidebar-close-btn {
          display: none;
          background: transparent;
          border: none;
          color: var(--text-muted);
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 4px 8px;
        }
        .sidebar-overlay {
          display: none;
        }
        @media (max-width: 900px) {
          .sidebar {
            position: fixed;
            top: 0;
            left: 0;
            width: var(--sidebar-w) !important;
            transform: translateX(-100%);
            visibility: hidden;
            transition: transform 0.25s ease, box-shadow 0.25s ease, visibility 0.25s;
            z-index: 210;
            box-shadow: none;
            overflow: hidden !important;
          }
          .sidebar-open {
            transform: translateX(0);
            visibility: visible;
            box-shadow: 6px 0 28px rgba(0, 0, 0, 0.28);
          }
          .sidebar-collapse-toggle {
            display: none;
          }
          .sidebar-collapsed [data-tooltip]::after {
            display: none;
          }
          .sidebar-collapsed .sidebar-brand-name,
          .sidebar-collapsed .nav-label {
            display: inline;
          }
          .sidebar-collapsed .nav-section-heading {
            display: block;
          }
          .sidebar-collapsed .footer-extras {
            display: block;
          }
          .sidebar-collapsed .sidebar-head {
            flex-direction: row;
            justify-content: space-between;
            padding-left: 8px;
            padding-right: 8px;
            padding-bottom: 26px;
          }
          .sidebar-collapsed .nav-link {
            justify-content: flex-start;
          }
          .nav-link,
          .sidebar-collapsed .nav-link {
            padding: 10px 14px;
          }
          .sidebar-close-btn {
            display: inline-flex;
          }
          .sidebar-overlay {
            display: block;
            position: fixed;
            inset: 0;
            background: var(--overlay-scrim);
            z-index: 200;
          }
        }
        @media (max-width: 480px) {
          .sidebar {
            width: min(var(--sidebar-w), 82vw) !important;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .sidebar,
          .sidebar-collapse-toggle { transition: none; }
        }
      `}</style>
    </>
  );
}
