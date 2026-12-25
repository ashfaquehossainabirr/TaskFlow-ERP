import { useEffect } from 'react';
import NotificationBell from './NotificationBell';
import { useIsCompact } from '../hooks/useMediaQuery';

// Header (title, subtitle, actions) and content of one page. The sidebar and the
// mobile top bar live in AppLayout.
export default function PageShell({ title, subtitle, actions, children }) {
  const isCompact = useIsCompact();

  useEffect(() => {
    document.title = `${title} · TaskFlow ERP`;
  }, [title]);

  return (
    <>
      <header className="page-header">
        <div className="page-heading">
          <h1 className="page-title">{title}</h1>
          {subtitle && <p className="page-subtitle">{subtitle}</p>}
        </div>
        {(actions || !isCompact) && (
          <div className="page-actions">
            {actions}
            {!isCompact && <NotificationBell />}
          </div>
        )}
      </header>
      {children}
    </>
  );
}
