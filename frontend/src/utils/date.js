// Date-only values (deadlines, due dates, attendance days, expense dates) come
// from the API as midnight UTC of the chosen day. Reading them with plain
// `new Date(x)` shows the previous day for anyone west of UTC, so every
// date-only value goes through these helpers. Real timestamps (createdAt,
// paidOn, ...) use formatTimestamp instead.

const DAY_MS = 24 * 60 * 60 * 1000;
const pad = (n) => String(n).padStart(2, '0');

const DAY_FORMAT = { year: 'numeric', month: 'short', day: 'numeric' };

// Local midnight of the calendar day the value stands for, or null.
export function parseDay(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

// "YYYY-MM-DD" of a date-only value, as used by <DatePicker> and as a map key.
export function toDayKey(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}

// "YYYY-MM-DD" of a local Date object (what the user's own calendar says).
export const localDayKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const todayKey = () => localDayKey(new Date());
export const currentMonthKey = () => todayKey().slice(0, 7);

// Every day from start to end (inclusive) as "YYYY-MM-DD", capped at `max` days.
export function dayRange(startKey, endKey, max = 62) {
  const start = new Date(startKey).getTime();
  const end = new Date(endKey).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return [];
  const count = Math.min(Math.round((end - start) / DAY_MS) + 1, max);
  return Array.from({ length: count }, (_, i) => new Date(start + i * DAY_MS).toISOString().slice(0, 10));
}

// Whole days from today to a date-only value (negative when it has passed).
export function daysFromToday(value) {
  const day = parseDay(value);
  if (!day) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((day - today) / DAY_MS);
}

export function formatDay(value, options = DAY_FORMAT) {
  const day = parseDay(value);
  return day ? day.toLocaleDateString(undefined, options) : '—';
}

export function formatTimestamp(value, options = DAY_FORMAT) {
  return value ? new Date(value).toLocaleDateString(undefined, options) : '—';
}
export function formatDateTime(value) {
  return value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';
}

export function formatMonthKey(key) {
  return formatDay(`${key}-01`, { month: 'long', year: 'numeric' });
}
