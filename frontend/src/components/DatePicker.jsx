import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Themed date picker (drop-in for <input type="date"> and <input type="month">).
 * - value / min / max use the same strings as native inputs: 'YYYY-MM-DD' (or 'YYYY-MM' with mode="month")
 * - onChange receives an input-like event: { target: { name, value } }
 */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const POPOVER_W = 296;

const pad = (n) => String(n).padStart(2, '0');
const toIso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const toMonthIso = (y, m) => `${y}-${pad(m + 1)}`;

function parse(value, mode) {
  if (!value) return null;
  const parts = String(value).slice(0, 10).split('-').map(Number);
  if (!parts[0] || !parts[1]) return null;
  return { y: parts[0], m: parts[1] - 1, d: mode === 'month' ? 1 : parts[2] || 1 };
}

function formatDisplay(value, mode) {
  const p = parse(value, mode);
  if (!p) return '';
  if (mode === 'month') return `${MONTHS[p.m]} ${p.y}`;
  return new Date(p.y, p.m, p.d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function CalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
    </svg>
  );
}

function Chevron({ dir }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === 'left' ? 'M14.5 6l-6 6 6 6' : 'M9.5 6l6 6-6 6'} />
    </svg>
  );
}

export default function DatePicker({
  value = '',
  onChange,
  min,
  max,
  mode = 'date',
  name,
  id,
  disabled = false,
  required = false,
  placeholder,
  className = '',
  style,
}) {
  const isMonth = mode === 'month';
  const selected = useMemo(() => parse(value, mode), [value, mode]);
  const today = useMemo(() => {
    const t = new Date();
    return { y: t.getFullYear(), m: t.getMonth(), d: t.getDate() };
  }, []);

  const [open, setOpen] = useState(false);
  const [view, setView] = useState('days'); // 'days' | 'months'
  const [cursor, setCursor] = useState({ y: today.y, m: today.m });
  const [pos, setPos] = useState(null);
  const triggerRef = useRef(null);
  const popRef = useRef(null);

  const openPicker = () => {
    if (disabled) return;
    const base = selected || today;
    setCursor({ y: base.y, m: base.m });
    setView(isMonth ? 'months' : 'days');
    setOpen(true);
  };

  const close = useCallback((refocus = false) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }, []);

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(POPOVER_W, vw - 16);
    const popH = popRef.current?.offsetHeight || 340;
    let left = r.left;
    if (left + width > vw - 8) left = vw - width - 8;
    if (left < 8) left = 8;
    const below = vh - r.bottom;
    const above = r.top;
    let top;
    if (below >= popH + 12 || below >= above) top = r.bottom + 6;
    else top = r.top - popH - 6;
    top = Math.max(8, Math.min(top, vh - popH - 8));
    setPos({ top, left, width });
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, view, cursor, place]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (popRef.current?.contains(e.target) || triggerRef.current?.contains(e.target)) return;
      close();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        // Close only the calendar, not the dialog it was opened from.
        e.preventDefault();
        e.stopPropagation();
        close(true);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, close, place]);

  const emit = (next) => {
    onChange?.({ target: { name, value: next } });
  };

  const minP = parse(min, mode);
  const maxP = parse(max, mode);
  const dayDisabled = (y, m, d) => {
    const v = y * 10000 + m * 100 + d;
    if (minP && v < minP.y * 10000 + minP.m * 100 + minP.d) return true;
    if (maxP && v > maxP.y * 10000 + maxP.m * 100 + maxP.d) return true;
    return false;
  };
  const monthDisabled = (y, m) => {
    const v = y * 100 + m;
    if (minP && v < minP.y * 100 + minP.m) return true;
    if (maxP && v > maxP.y * 100 + maxP.m) return true;
    return false;
  };

  const shiftMonth = (delta) => {
    setCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };

  const pickDay = (d) => {
    emit(toIso(cursor.y, cursor.m, d));
    close(true);
  };
  const pickMonth = (m) => {
    if (isMonth) {
      emit(toMonthIso(cursor.y, m));
      close(true);
    } else {
      setCursor((c) => ({ ...c, m }));
      setView('days');
    }
  };
  const pickToday = () => {
    if (isMonth ? monthDisabled(today.y, today.m) : dayDisabled(today.y, today.m, today.d)) return;
    emit(isMonth ? toMonthIso(today.y, today.m) : toIso(today.y, today.m, today.d));
    close(true);
  };
  const clear = () => {
    emit('');
    close(true);
  };

  const cells = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1).getDay();
    const count = new Date(cursor.y, cursor.m + 1, 0).getDate();
    const list = Array(first).fill(null);
    for (let d = 1; d <= count; d += 1) list.push(d);
    return list;
  }, [cursor]);

  const label = formatDisplay(value, mode);
  const hint = placeholder || (isMonth ? 'Select month' : 'Select date');

  const popover = open && (
    <div
      ref={popRef}
      className="dp-pop"
      role="dialog"
      aria-label={isMonth ? 'Choose month' : 'Choose date'}
      style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, width: pos?.width ?? POPOVER_W, visibility: pos ? 'visible' : 'hidden' }}
    >
      <div className="dp-head">
        <button type="button" className="dp-nav" aria-label={view === 'days' ? 'Previous month' : 'Previous year'} onClick={() => (view === 'days' ? shiftMonth(-1) : setCursor((c) => ({ ...c, y: c.y - 1 })))}>
          <Chevron dir="left" />
        </button>
        {view === 'days' ? (
          <button type="button" className="dp-title" onClick={() => setView('months')} aria-label="Choose month and year">
            {MONTHS[cursor.m]} {cursor.y}
          </button>
        ) : (
          <span className="dp-title dp-title-static">{cursor.y}</span>
        )}
        <button type="button" className="dp-nav" aria-label={view === 'days' ? 'Next month' : 'Next year'} onClick={() => (view === 'days' ? shiftMonth(1) : setCursor((c) => ({ ...c, y: c.y + 1 })))}>
          <Chevron dir="right" />
        </button>
      </div>

      {view === 'days' ? (
        <>
          <div className="dp-grid dp-weekdays">
            {WEEKDAYS.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="dp-grid">
            {cells.map((d, i) => {
              if (d === null) return <span key={`e${i}`} />;
              const isSel = selected && selected.y === cursor.y && selected.m === cursor.m && selected.d === d;
              const isToday = today.y === cursor.y && today.m === cursor.m && today.d === d;
              const dis = dayDisabled(cursor.y, cursor.m, d);
              return (
                <button
                  key={d}
                  type="button"
                  disabled={dis}
                  onClick={() => pickDay(d)}
                  className={`dp-day${isSel ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`}
                  aria-label={new Date(cursor.y, cursor.m, d).toDateString()}
                  aria-pressed={!!isSel}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <div className="dp-months">
          {MONTHS.map((mn, i) => {
            const isSel = selected && selected.y === cursor.y && selected.m === i;
            const isToday = today.y === cursor.y && today.m === i;
            return (
              <button
                key={mn}
                type="button"
                disabled={monthDisabled(cursor.y, i)}
                onClick={() => pickMonth(i)}
                className={`dp-month${isSel ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`}
              >
                {mn.slice(0, 3)}
              </button>
            );
          })}
        </div>
      )}

      <div className="dp-foot">
        <button type="button" className="dp-link" onClick={pickToday}>
          {isMonth ? 'This month' : 'Today'}
        </button>
        {!required && value ? (
          <button type="button" className="dp-link dp-link-muted" onClick={clear}>
            Clear
          </button>
        ) : (
          <span />
        )}
      </div>
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        disabled={disabled}
        className={`dp-trigger ${open ? 'is-open' : ''} ${className}`.trim()}
        style={style}
        onClick={() => (open ? close() : openPicker())}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span className={label ? 'dp-value' : 'dp-placeholder'}>{label || hint}</span>
        <span className="dp-icon">
          <CalendarIcon />
        </span>
      </button>
      {popover && createPortal(popover, document.body)}
    </>
  );
}
