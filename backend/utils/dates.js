// One place for every "which calendar day is this?" decision.
//
// Date-only values (attendance day, deadline, due date, expense date) are stored
// as midnight UTC of the chosen day, which is exactly what the frontend sends
// ("2026-01-31"). They must always be read back in UTC, never in the server's
// own time zone, or they shift by a day on servers outside UTC.
//
// "Today" and real timestamps (paidDate, status changes) depend on where the
// company is: set APP_TIMEZONE (e.g. Asia/Dhaka). It defaults to the server's zone.

const DAY_MS = 24 * 60 * 60 * 1000;

function resolveTimeZone() {
  const configured = (process.env.APP_TIMEZONE || '').trim();
  const fallback = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  if (!configured) return fallback;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: configured });
    return configured;
  } catch {
    console.warn(`APP_TIMEZONE "${configured}" is not a valid time zone, using ${fallback}`);
    return fallback;
  }
}

const TIME_ZONE = resolveTimeZone();

const zonedFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

function zonedParts(date) {
  return zonedFormatter.formatToParts(date).reduce((acc, part) => {
    if (part.type !== 'literal') acc[part.type] = Number(part.value);
    return acc;
  }, {});
}

// "2026-01-31" (or a full ISO string) -> midnight UTC of that day, null if invalid.
function parseDay(value) {
  if (value === undefined || value === null || value === '') return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function addDays(day, count) {
  return new Date(day.getTime() + count * DAY_MS);
}

// Today's calendar day in the company's time zone, as a date-only value.
function today() {
  const p = zonedParts(new Date());
  return new Date(Date.UTC(p.year, p.month - 1, p.day));
}

// A date-only value is overdue once its whole day has passed.
function isPastDay(day) {
  return Boolean(day) && new Date(day) < today();
}

function daysUntil(day) {
  return Math.round((parseDay(day) - today()) / DAY_MS);
}

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const isValidMonth = (value) => typeof value === 'string' && MONTH_PATTERN.test(value);

const toMonthKey = (year, monthIndex) => new Date(Date.UTC(year, monthIndex, 1)).toISOString().slice(0, 7);

// Month a real timestamp falls in, in the company's time zone.
function monthKeyOf(timestamp) {
  const p = zonedParts(new Date(timestamp));
  return toMonthKey(p.year, p.month - 1);
}

const currentMonthKey = () => monthKeyOf(new Date());

function shiftMonth(key, count) {
  const [year, month] = key.split('-').map(Number);
  return toMonthKey(year, month - 1 + count);
}

// Range of date-only values inside a "YYYY-MM" month.
function monthRange(key) {
  const [year, month] = key.split('-').map(Number);
  return { start: new Date(Date.UTC(year, month - 1, 1)), end: new Date(Date.UTC(year, month, 1)) };
}

const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

// The exact moment a calendar day starts in the company's time zone.
function startOfZonedDay(year, monthIndex, day) {
  const wanted = Date.UTC(year, monthIndex, day);
  const offsetAt = (time) => {
    const p = zonedParts(new Date(time));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - time;
  };
  const guess = wanted - offsetAt(wanted);
  return new Date(wanted - offsetAt(guess));
}

const formatWith = (timeZone, options) => (value) =>
  new Date(value).toLocaleDateString('en-US', { timeZone, ...options });
const DAY_FORMAT = { year: 'numeric', month: 'short', day: 'numeric' };
const formatDay = formatWith('UTC', DAY_FORMAT); // for date-only values
const formatTimestamp = formatWith(TIME_ZONE, DAY_FORMAT); // for real timestamps
const formatMonth = (key) => formatWith('UTC', { month: 'long', year: 'numeric' })(monthRange(key).start);

module.exports = {
  TIME_ZONE,
  zonedParts,
  parseDay,
  addDays,
  today,
  isPastDay,
  daysUntil,
  isValidMonth,
  monthKeyOf,
  currentMonthKey,
  shiftMonth,
  monthRange,
  daysInMonth,
  startOfZonedDay,
  formatDay,
  formatTimestamp,
  formatMonth,
};
