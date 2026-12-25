import { Suspense, useCallback, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import NotificationBell from './NotificationBell';
import ErrorBoundary from './ErrorBoundary';
import Spinner from './Spinner';
import { useIsCompact } from '../hooks/useMediaQuery';

// Frame around every signed-in page. It stays mounted while navigating, so the
// sidebar keeps its scroll position and only the page itself changes.
export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);
  const isCompact = useIsCompact();
  const { pathname } = useLocation();

  return (
    <div className="page-shell">
      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />

      <div className="mobile-topbar">
        <button
          type="button"
          className="hamburger-btn"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open menu"
          aria-expanded={sidebarOpen}
        >
          <span />
          <span />
          <span />
        </button>
        <span className="mobile-topbar-title">
          TaskFlow
          <span className="mobile-topbar-title-suffix">ERP</span>
        </span>
        <div className="mobile-topbar-spacer" />
        {isCompact && <NotificationBell />}
      </div>

      <main className="page-main" key={pathname}>
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className="page-loading">
                <Spinner label="Loading…" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  );
}
