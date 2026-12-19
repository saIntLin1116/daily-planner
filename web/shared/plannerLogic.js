import {
  addDaysToDateKey,
  daysBetweenDateKeys,
  makeDateKey,
  parseDateKey,
  taipeiDateKey,
} from './dates.js';

export {
  addDaysToDateKey,
  daysBetweenDateKeys,
  makeDateKey,
  parseDateKey,
  taipeiDateKey,
};

const VALID_TIME_BUCKETS = new Set(['unassigned', 'morning', 'afternoon', 'evening']);
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24H_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

/**
 * Checks whether a value is a `YYYY-MM-DD` date key string.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidDateKey(value) {
  return typeof value === 'string' && DATE_KEY_PATTERN.test(value);
}

/**
 * Returns minutes since midnight (0..1439) in `Asia/Taipei` for a given Date.
 * @param {Date} [date]
 * @returns {number}
 */
export function taipeiMinutesFromDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Taipei',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return (Number(values.hour) % 24) * 60 + Number(values.minute);
}

/**
 * Parses a 24-hour `HH:MM` string into minutes since midnight, or null if invalid.
 * @param {unknown} timeStr
 * @returns {number | null}
 */
export function timeStringToMinutes(timeStr) {
  if (typeof timeStr !== 'string' || !TIME_24H_PATTERN.test(timeStr)) return null;
  return Number(timeStr.slice(0, 2)) * 60 + Number(timeStr.slice(3, 5));
}

/**
 * Maps minutes since midnight (0..1439) to a Daily Planner v2 time bucket.
 * Morning: 05:00-11:59, Afternoon: 12:00-17:59, Evening: 18:00-04:59.
 * @param {number | null} mins
 * @returns {'unassigned' | 'morning' | 'afternoon' | 'evening'}
 */
export function computeBucketFromMinutes(mins) {
  if (mins === null || !Number.isFinite(mins)) return 'unassigned';
  const hh = Math.floor(mins / 60);
  if (hh >= 5 && hh <= 11) return 'morning';
  if (hh >= 12 && hh <= 17) return 'afternoon';
  return 'evening';
}

/**
 * Computes a time bucket (`morning` | `afternoon` | `evening` | `unassigned`) from `HH:MM`.
 * @param {unknown} timeStr
 * @returns {'unassigned' | 'morning' | 'afternoon' | 'evening'}
 */
export function computeBucketFromTime(timeStr) {
  return computeBucketFromMinutes(timeStringToMinutes(timeStr));
}

/**
 * Returns the active time bucket ID for the given instant in `Asia/Taipei`.
 * @param {Date} [date]
 * @returns {'morning' | 'afternoon' | 'evening'}
 */
export function currentPeriodBucketId(date = new Date()) {
  return computeBucketFromMinutes(taipeiMinutesFromDate(date));
}

/**
 * Resolves the effective time bucket for a task, honoring explicit `timeBucket`
 * or falling back to `reminderTime`.
 * @param {Record<string, any> | null | undefined} task
 * @returns {'unassigned' | 'morning' | 'afternoon' | 'evening'}
 */
export function resolveTaskBucket(task) {
  if (!task) return 'unassigned';
  if (VALID_TIME_BUCKETS.has(task.timeBucket)) {
    return task.timeBucket;
  }
  if (task.reminderTime) return computeBucketFromTime(task.reminderTime);
  return 'unassigned';
}

/**
 * Resolves the effective time bucket for a calendar event (`allDay` or missing time defaults to `morning`).
 * @param {Record<string, any> | null | undefined} item
 * @returns {'morning' | 'afternoon' | 'evening'}
 */
export function resolveEventBucket(item) {
  if (!item || item.allDay) return 'morning';
  const bucket = computeBucketFromTime(item.startTime || item.time || '');
  return bucket === 'unassigned' ? 'morning' : bucket;
}

/**
 * Collects unique, sorted valid `YYYY-MM-DD` planned dates from a task.
 * @param {Record<string, any> | null | undefined} task
 * @returns {string[]}
 */
export function getTaskPlannedDates(task) {
  const dates = new Set();
  if (Array.isArray(task?.plannedDates)) {
    task.plannedDates.forEach((d) => {
      if (isValidDateKey(d)) dates.add(d);
    });
  }
  if (isValidDateKey(task?.plannedDate)) {
    dates.add(task.plannedDate);
  }
  return [...dates].sort();
}

/**
 * Checks whether a task is scheduled on the given `YYYY-MM-DD` date key.
 * @param {Record<string, any> | null | undefined} task
 * @param {string} dateKey
 * @returns {boolean}
 */
export function isTaskPlannedOnDate(task, dateKey) {
  if (!dateKey) return false;
  return getTaskPlannedDates(task).includes(dateKey);
}

/**
 * Picks the primary planned date from sorted dates (today > earliest upcoming > earliest past).
 * @param {string[]} dates
 * @param {string} [todayKey]
 * @returns {string | null}
 */
export function pickPrimaryPlannedDate(dates, todayKey = taipeiDateKey()) {
  if (!dates.length) return null;
  if (dates.includes(todayKey)) return todayKey;
  const upcoming = dates.find((d) => d >= todayKey);
  return upcoming || dates[0];
}

/**
 * Builds normalized `{ plannedDates, plannedDate }` patch data from raw date candidates.
 * @param {unknown[]} nextDates
 * @param {string} [todayKey]
 * @returns {{ plannedDates: string[], plannedDate: string | null }}
 */
export function buildPlannedDatesPatch(nextDates, todayKey = taipeiDateKey()) {
  const clean = [...new Set((nextDates || []).filter(isValidDateKey))].sort();
  return {
    plannedDates: clean,
    plannedDate: pickPrimaryPlannedDate(clean, todayKey),
  };
}

/**
 * Compares a planner date key against `todayKey` to classify history / today / future mode.
 * @param {string} dateKey
 * @param {string} [todayKey]
 * @returns {'history' | 'today' | 'future'}
 */
export function resolveDayMode(dateKey, todayKey = taipeiDateKey()) {
  if (dateKey < todayKey) return 'history';
  if (dateKey > todayKey) return 'future';
  return 'today';
}

/**
 * Formats due-date countdown metadata relative to `todayKey`.
 * @param {string} dueDateKey
 * @param {string} [todayKey]
 * @returns {{ text: string, urgent: boolean, diff: number } | null}
 */
export function formatDueCountdown(dueDateKey, todayKey = taipeiDateKey()) {
  const diff = daysBetweenDateKeys(todayKey, dueDateKey);
  if (diff === null || !Number.isFinite(diff)) return null;
  const shortDate = dueDateKey.slice(5).replace('-', '/');
  if (diff < 0) return { text: `已逾期 ${Math.abs(diff)} 天 · ${shortDate}`, urgent: true, diff };
  if (diff === 0) return { text: `今天截止 · ${shortDate}`, urgent: true, diff };
  if (diff === 1) return { text: `剩 1 天 · ${shortDate} 截止`, urgent: true, diff };
  return { text: `剩 ${diff} 天 · ${shortDate} 截止`, urgent: diff <= 3, diff };
}

/**
 * Formats the short badge label for a D-1 / D-0 / overdue due-alert strip item.
 * @param {number} diff
 * @returns {string}
 */
export function getDueAlertBadgeLabel(diff) {
  if (diff < 0) return `已逾期 ${Math.abs(diff)} 天`;
  if (diff === 0) return '今天截止';
  if (diff === 1) return '明天截止';
  return `剩 ${diff} 天`;
}

/**
 * Filters and sorts incomplete tasks whose due date is overdue, today (D-0), or tomorrow (D-1)
 * and not yet planned on `todayKey`.
 * @param {Array<Record<string, any>>} tasks
 * @param {string} [todayKey]
 * @returns {Array<Record<string, any>>}
 */
export function getDueAlertTasks(tasks, todayKey = taipeiDateKey()) {
  return (tasks || [])
    .filter((t) => {
      if (!t || t.status === 'done' || !t.dueDate) return false;
      if (isTaskPlannedOnDate(t, todayKey)) return false;
      const diff = daysBetweenDateKeys(todayKey, t.dueDate);
      return diff !== null && Number.isFinite(diff) && diff <= 1;
    })
    .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
}
