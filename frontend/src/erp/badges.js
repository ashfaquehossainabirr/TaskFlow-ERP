// Shared status label/color maps for the ERP modules (CRM, Finance, HR).
export const LEAD_STATUS_LABELS = {
  new: 'New',
  contacted: 'Contacted',
  qualified: 'Qualified',
  proposal: 'Proposal Sent',
  won: 'Won',
  lost: 'Lost',
};
export const LEAD_STATUS_COLORS = {
  new: 'var(--text-secondary)',
  contacted: 'var(--status-hold)',
  qualified: 'var(--accent-cyan)',
  proposal: 'var(--status-progress)',
  won: 'var(--status-delivered)',
  lost: 'var(--status-cancelled)',
};
export const LEAD_SOURCE_LABELS = {
  website: 'Website',
  referral: 'Referral',
  upwork: 'Upwork',
  fiverr: 'Fiverr',
  linkedin: 'LinkedIn',
  'cold-outreach': 'Cold Outreach',
  other: 'Other',
};

export const CLIENT_STATUS_COLORS = {
  active: 'var(--status-delivered)',
  inactive: 'var(--text-muted)',
};

export const INVOICE_STATUS_LABELS = {
  draft: 'Draft',
  sent: 'Sent',
  paid: 'Paid',
  overdue: 'Overdue',
  cancelled: 'Cancelled',
};
export const INVOICE_STATUS_COLORS = {
  draft: 'var(--text-secondary)',
  sent: 'var(--status-progress)',
  paid: 'var(--status-delivered)',
  overdue: 'var(--status-cancelled)',
  cancelled: 'var(--text-muted)',
};

export const EXPENSE_CATEGORY_LABELS = {
  'software-subscriptions': 'Software & Subscriptions',
  salaries: 'Salaries',
  'office-rent': 'Office Rent',
  utilities: 'Utilities',
  marketing: 'Marketing',
  'contractor-payments': 'Contractor Payments',
  equipment: 'Equipment',
  travel: 'Travel',
  other: 'Other',
};

export const PAYMENT_METHOD_LABELS = {
  'bank-transfer': 'Bank Transfer',
  card: 'Card',
  cash: 'Cash',
  paypal: 'PayPal',
  other: 'Other',
};

export const ATTENDANCE_STATUS_LABELS = {
  present: 'Present',
  absent: 'Absent',
  'half-day': 'Half Day',
  leave: 'Leave',
  holiday: 'Holiday',
  late: 'Late',
};
export const ATTENDANCE_STATUS_COLORS = {
  present: 'var(--status-delivered)',
  absent: 'var(--status-cancelled)',
  'half-day': 'var(--status-progress)',
  leave: 'var(--accent-cyan)',
  holiday: 'var(--text-muted)',
  late: 'var(--status-hold)',
};

// A day with no attendance record at all (admin hasn't set it yet) is
// distinct from an explicit "Absent" mark — shown as "N/A" in a deep
// gray so it reads as "not yet recorded" rather than a penalized day.
export const ATTENDANCE_NA_LABEL = 'N/A';
export const ATTENDANCE_NA_COLOR = 'var(--status-na)';

export const PAYROLL_STATUS_COLORS = {
  pending: 'var(--status-hold)',
  paid: 'var(--status-delivered)',
};

export function pillStyle(color) {
  return {
    display: 'inline-block',
    padding: '3px 9px',
    borderRadius: 999,
    background: `color-mix(in srgb, ${color} 14%, transparent)`,
    fontSize: 12,
    fontWeight: 600,
    textTransform: 'capitalize',
    whiteSpace: 'nowrap',
    color,
  };
}
