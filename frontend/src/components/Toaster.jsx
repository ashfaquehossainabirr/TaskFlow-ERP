import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { toast } from '../utils/toast';

const VISIBLE_MS = { success: 4000, error: 7000 };

function Toast({ item }) {
  useEffect(() => {
    const timer = setTimeout(() => toast.dismiss(item.id), VISIBLE_MS[item.type]);
    return () => clearTimeout(timer);
  }, [item.id, item.type]);

  const Icon = item.type === 'error' ? AlertTriangle : CheckCircle2;
  return (
    <div className={`toast toast-${item.type}`} role={item.type === 'error' ? 'alert' : 'status'}>
      <Icon size={18} aria-hidden="true" />
      <span>{item.message}</span>
      <button type="button" className="toast-close" onClick={() => toast.dismiss(item.id)} aria-label="Dismiss message">
        <X size={15} />
      </button>
    </div>
  );
}

export default function Toaster() {
  const [items, setItems] = useState([]);
  useEffect(() => toast.subscribe(setItems), []);

  if (items.length === 0) return null;
  return createPortal(
    <div className="toast-stack">
      {items.map((item) => (
        <Toast key={item.id} item={item} />
      ))}
    </div>,
    document.body
  );
}
