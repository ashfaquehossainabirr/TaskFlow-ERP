import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

// Open modals, last one on top. Escape closes only the top one, and the page
// behind stays locked until all of them are closed.
const openModals = [];

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';

function useModalBehaviour(boxRef, onClose) {
  const latestOnClose = useRef(onClose);
  latestOnClose.current = onClose;

  useEffect(() => {
    const token = {};
    openModals.push(token);
    const previousFocus = document.activeElement;
    document.body.style.overflow = 'hidden';
    if (!boxRef.current.contains(document.activeElement)) boxRef.current.focus();

    const onKeyDown = (event) => {
      if (openModals[openModals.length - 1] !== token) return;
      if (event.key === 'Escape' && !event.defaultPrevented) {
        latestOnClose.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = [...boxRef.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === boxRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      openModals.splice(openModals.indexOf(token), 1);
      if (openModals.length === 0) document.body.style.overflow = '';
      previousFocus?.focus?.();
    };
  }, [boxRef]);
}

export default function Modal({ title, onClose, children, width = 480 }) {
  const boxRef = useRef(null);
  const titleId = useId();
  // Selecting text in a field and letting go outside the box must not close the
  // form, so the press has to start on the backdrop as well.
  const pressedBackdrop = useRef(false);
  useModalBehaviour(boxRef, onClose);

  const modal = (
    <div
      onMouseDown={(e) => {
        pressedBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && pressedBackdrop.current) onClose();
      }}
      className="app-modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--overlay-scrim)',
        backdropFilter: 'blur(2px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 999,
        padding: 20,
      }}
    >
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="app-modal-box"
        style={{
          width: '100%',
          maxWidth: width,
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--bg-panel-raised)',
          border: '1px solid var(--border-hairline)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.5)',
        }}
      >
        <div
          className="app-modal-header"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            padding: '18px 22px',
            borderBottom: '1px solid var(--border-hairline-soft)',
            flexShrink: 0,
            position: 'sticky',
            top: 0,
            background: 'inherit',
            borderTopLeftRadius: 'var(--radius-lg)',
            borderTopRightRadius: 'var(--radius-lg)',
            zIndex: 1,
          }}
        >
          <h2
            id={titleId}
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 17,
              fontWeight: 700,
              margin: 0,
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              fontSize: 22,
              cursor: 'pointer',
              lineHeight: 1,
              width: 36,
              height: 36,
              margin: '-6px -8px -6px 0',
              padding: 0,
              flexShrink: 0,
            }}
          >
            ×
          </button>
        </div>
        <div
          className="app-modal-body"
          style={{
            padding: 22,
            overflowY: 'auto',
            minHeight: 0,
          }}
        >
          {children}
        </div>
      </div>
      <style>{`
        [data-theme='light'] .app-modal-box {
          background: var(--bg-panel) !important;
        }

        @keyframes app-modal-overlay-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes app-modal-box-in {
          from {
            opacity: 0;
            transform: translateY(18px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .app-modal-box:focus { outline: none; }
        .app-modal-overlay {
          animation: app-modal-overlay-in 0.2s ease both;
        }
        .app-modal-box {
          animation: app-modal-box-in 0.28s cubic-bezier(0.2, 0.7, 0.3, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .app-modal-overlay,
          .app-modal-box {
            animation-duration: 0.001ms !important;
          }
        }

        @media screen and (max-width: 640px) {
          .app-modal-overlay {
            padding: 16px !important;
            align-items: center !important;
          }
          .app-modal-box {
            max-width: 100% !important;
            width: 100% !important;
            max-height: 88dvh !important;
            border-radius: var(--radius-lg) !important;
          }
          .app-modal-header {
            padding: 14px 16px !important;
          }
          .app-modal-body {
            padding: 16px !important;
          }
        }
      `}</style>
    </div>
  );

  return createPortal(modal, document.body);
}
