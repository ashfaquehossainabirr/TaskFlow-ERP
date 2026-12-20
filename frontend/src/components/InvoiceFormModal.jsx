import { useState } from 'react';
import Modal from './Modal';
import SearchSelect from './SearchSelect';
import { fieldWrap, labelStyle, inputStyle, primaryBtn, secondaryBtn, errorBanner } from './formStyles';
import { INVOICE_STATUS_LABELS } from '../erp/badges';
import { exactMoney } from '../utils/currency';
import DatePicker from './DatePicker';

const toDateInputValue = (d) => {
  if (!d) return '';
  const date = new Date(d);
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().slice(0, 10);
};

const emptyItem = () => ({ description: '', quantity: 1, rate: 0 });

export default function InvoiceFormModal({ invoice, clients, projects, onClose, onSaved, onSubmit }) {
  const isEdit = Boolean(invoice);

  const [form, setForm] = useState({
    client: invoice?.client?._id || invoice?.client || '',
    project: invoice?.project?._id || invoice?.project || '',
    status: invoice?.status || 'draft',
    issueDate: toDateInputValue(invoice?.issueDate) || toDateInputValue(new Date()),
    dueDate: toDateInputValue(invoice?.dueDate) || '',
    taxPercent: invoice?.taxPercent ?? 0,
    discount: invoice?.discount ?? 0,
    notes: invoice?.notes || '',
  });
  const [items, setItems] = useState(
    invoice?.items?.length ? invoice.items.map((it) => ({ ...it })) : [emptyItem()]
  );

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const update = (key) => (e) =>
    setForm((f) => ({
      ...f,
      [key]: e.target.value,
    }));

  const updateItem = (idx, key) => (e) => {
    const value = key === 'description' ? e.target.value : Number(e.target.value);
    setItems((list) => list.map((it, i) => (i === idx ? { ...it, [key]: value } : it)));
  };

  const addItem = () => setItems((list) => [...list, emptyItem()]);
  const removeItem = (idx) => setItems((list) => (list.length > 1 ? list.filter((_, i) => i !== idx) : list));

  const subtotal = items.reduce((sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.rate) || 0), 0);
  const taxAmount = (subtotal * (Number(form.taxPercent) || 0)) / 100;
  const total = Math.max(0, subtotal + taxAmount - (Number(form.discount) || 0));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.client) {
      setError('Client is required.');
      return;
    }
    if (!form.dueDate) {
      setError('Due date is required.');
      return;
    }
    if (items.some((it) => !it.description.trim())) {
      setError('Every line item needs a description.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        project: form.project || null,
        taxPercent: Number(form.taxPercent) || 0,
        discount: Number(form.discount) || 0,
        items: items.map((it) => ({
          description: it.description,
          quantity: Number(it.quantity) || 0,
          rate: Number(it.rate) || 0,
        })),
      };
      await onSubmit(payload, invoice?._id);
      onSaved();
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong while saving the invoice.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={isEdit ? `Edit ${invoice.invoiceNumber}` : 'New invoice'} onClose={onClose} width={640}>
      <style>{`
        .form-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .form-grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }
        @media (max-width: 480px) { .form-grid-2, .form-grid-3 { grid-template-columns: 1fr; } }
        .item-row { display: grid; grid-template-columns: 1fr 70px 90px 90px 28px; gap: 8px; align-items: center; margin-bottom: 8px; }
        .item-row > * { min-width: 0; }
        .item-lbl { display: none; font-size: 11px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 4px; }
        .item-head span { font-size: 11px; color: var(--text-muted); text-transform: uppercase; }
        .item-amt-val { font-size: 13px; font-weight: 600; }
        .item-remove { background: transparent; border: none; color: var(--status-cancelled); cursor: pointer; font-size: 16px; }

        /* Tablet and mobile: each line item becomes a labelled card */
        @media (max-width: 1024px) {
          .item-head { display: none; }
          .item-card {
            grid-template-areas: 'desc desc desc rm' 'qty rate amt amt';
            grid-template-columns: 1fr 1fr 1fr 40px;
            gap: 10px 10px;
            align-items: end;
            padding: 12px;
            margin-bottom: 10px;
            background: var(--bg-inset);
            border: 1px solid var(--border-hairline);
            border-radius: 10px;
          }
          .item-lbl { display: block; }
          .item-desc { grid-area: desc; }
          .item-qty { grid-area: qty; }
          .item-rate { grid-area: rate; }
          .item-amt { grid-area: amt; }
          .item-remove {
            grid-area: rm;
            width: 40px; height: 40px;
            display: flex; align-items: center; justify-content: center;
            border: 1px solid var(--border-hairline); border-radius: 8px;
            font-size: 20px; line-height: 1;
          }
          .item-amt-val {
            display: flex; align-items: center; justify-content: flex-start;
            min-height: 40px; padding: 0 12px; font-size: 14px;
            border: 1px dashed var(--border-hairline); border-radius: 8px;
          }
        }
        @media (max-width: 420px) {
          .item-card { grid-template-areas: 'desc desc desc rm' 'qty rate rate rate' 'amt amt amt amt'; grid-template-columns: 1fr 1fr 1fr 40px; }
        }
      `}</style>
      <form onSubmit={handleSubmit}>
        {error && <div style={errorBanner}>{error}</div>}

        <div className="form-grid-2">
          <div style={fieldWrap}>
            <label style={labelStyle}>Client</label>
            <SearchSelect
              items={clients}
              value={form.client}
              onChange={(id) => setForm((f) => ({ ...f, client: id }))}
              getLabel={(c) => c.name}
              getSubLabel={(c) => c.company}
              placeholder="Search clients…"
              emptyOptionLabel="No clients match"
            />
          </div>
          <div style={fieldWrap}>
            <label style={labelStyle}>Project (optional)</label>
            <SearchSelect
              items={projects}
              value={form.project}
              onChange={(id) => setForm((f) => ({ ...f, project: id }))}
              getLabel={(p) => p.name}
              placeholder="Search projects…"
              emptyOptionLabel="No projects match"
            />
          </div>
        </div>

        <div className="form-grid-3">
          <div style={fieldWrap}>
            <label style={labelStyle}>Status</label>
            <select style={inputStyle} value={form.status} onChange={update('status')}>
              {Object.entries(INVOICE_STATUS_LABELS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div style={fieldWrap}>
            <label style={labelStyle}>Issue date</label>
            <DatePicker style={inputStyle} value={form.issueDate} onChange={update('issueDate')} />
          </div>
          <div style={fieldWrap}>
            <label style={labelStyle}>Due date</label>
            <DatePicker style={inputStyle} value={form.dueDate} onChange={update('dueDate')} />
          </div>
        </div>

        <div style={{ ...fieldWrap, marginTop: 4 }}>
          <label style={labelStyle}>Line items</label>
          <div className="item-row item-head" style={{ marginBottom: 4 }}>
            <span>Description</span>
            <span>Qty</span>
            <span>Rate</span>
            <span>Amount</span>
            <span />
          </div>
          {items.map((it, idx) => (
            <div className="item-row item-card" key={idx}>
              <div className="item-desc">
                <span className="item-lbl">Description</span>
                <input
                  style={inputStyle}
                  value={it.description}
                  onChange={updateItem(idx, 'description')}
                  placeholder="e.g. Frontend development — Sprint 3"
                />
              </div>
              <div className="item-qty">
                <span className="item-lbl">Qty</span>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  style={inputStyle}
                  value={it.quantity}
                  onChange={updateItem(idx, 'quantity')}
                />
              </div>
              <div className="item-rate">
                <span className="item-lbl">Rate</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  style={inputStyle}
                  value={it.rate}
                  onChange={updateItem(idx, 'rate')}
                />
              </div>
              <div className="item-amt">
                <span className="item-lbl">Amount</span>
                <div className="item-amt-val mono">
                  {exactMoney((Number(it.quantity) || 0) * (Number(it.rate) || 0))}
                </div>
              </div>
              <button type="button" className="item-remove" onClick={() => removeItem(idx)} aria-label="Remove item">
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={addItem}
            style={{ ...secondaryBtn, marginTop: 4, padding: '6px 12px', fontSize: 12.5 }}
          >
            + Add line item
          </button>
        </div>

        <div className="form-grid-2" style={{ marginTop: 8 }}>
          <div style={fieldWrap}>
            <label style={labelStyle}>Tax (%)</label>
            <input type="number" min="0" step="0.1" style={inputStyle} value={form.taxPercent} onChange={update('taxPercent')} />
          </div>
          <div style={fieldWrap}>
            <label style={labelStyle}>Discount ($)</label>
            <input type="number" min="0" step="0.01" style={inputStyle} value={form.discount} onChange={update('discount')} />
          </div>
        </div>

        <div
          style={{
            background: 'var(--bg-inset)',
            border: '1px solid var(--border-hairline)',
            borderRadius: 8,
            padding: '12px 16px',
            marginBottom: 16,
            fontSize: 13.5,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ color: 'var(--text-secondary)' }}>Subtotal</span>
            <span className="mono">{exactMoney(subtotal)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ color: 'var(--text-secondary)' }}>Tax</span>
            <span className="mono">{exactMoney(taxAmount)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ color: 'var(--text-secondary)' }}>Discount</span>
            <span className="mono">−{exactMoney(form.discount || 0)}</span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              paddingTop: 8,
              marginTop: 4,
              borderTop: '1px solid var(--border-hairline)',
              fontWeight: 700,
              fontSize: 15,
            }}
          >
            <span>Total</span>
            <span className="mono">{exactMoney(total)}</span>
          </div>
        </div>

        <div style={fieldWrap}>
          <label style={labelStyle}>Notes</label>
          <textarea
            style={{ ...inputStyle, minHeight: 60, resize: 'vertical' }}
            value={form.notes}
            onChange={update('notes')}
            placeholder="Payment terms, thank-you note, etc."
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
          <button type="button" style={secondaryBtn} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" style={primaryBtn} disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create invoice'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
