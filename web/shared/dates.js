// Taipei timezone (Asia/Taipei) date utilities shared across planner editions.

export const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

export function taipeiDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function parseDateKey(dateKey) {
  const [y, m, d] = String(dateKey).split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function makeDateKey(year, monthIndex, day) {
  const d = new Date(Date.UTC(year, monthIndex, day));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dayStr = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${dayStr}`;
}

export function addDaysToDateKey(dateKey, days) {
  const d = parseDateKey(dateKey);
  d.setUTCDate(d.getUTCDate() + days);
  return makeDateKey(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function daysBetweenDateKeys(fromKey, toKey) {
  if (!fromKey || !toKey) return null;
  const a = parseDateKey(fromKey).getTime();
  const b = parseDateKey(toKey).getTime();
  return Math.round((b - a) / 86400000);
}

export function formatShortDate(dateKey) {
  if (!dateKey || typeof dateKey !== 'string') return '';
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${Number(parts[1])}/${Number(parts[2])}`;
}

export function formatFullDateLabel(dateKey) {
  const d = parseDateKey(dateKey);
  const wd = WEEKDAY_LABELS[d.getUTCDay()];
  return `${d.getUTCFullYear()} 年 ${d.getUTCMonth() + 1} 月 ${d.getUTCDate()} 日（週${wd}）`;
}

export function getWeekDates(anchorDateKey) {
  const d = parseDateKey(anchorDateKey);
  const sundayKey = addDaysToDateKey(anchorDateKey, -d.getUTCDay());
  return Array.from({ length: 7 }, (_, i) => addDaysToDateKey(sundayKey, i));
}

/**
 * Returns 35 or 42 cells covering the full month grid (Sun -> Sat).
 */
export function getMonthGridDates(year, monthIndex) {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const startOffset = firstDay.getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;
  const startKey = makeDateKey(year, monthIndex, 1 - startOffset);
  return Array.from({ length: totalCells }, (_, i) => {
    const dateKey = addDaysToDateKey(startKey, i);
    const parsed = parseDateKey(dateKey);
    return {
      dateKey,
      day: parsed.getUTCDate(),
      isOutsideMonth: parsed.getUTCMonth() !== monthIndex,
    };
  });
}

export function currentTaipeiClock() {
  return new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
}

export function currentTimeBucket() {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Taipei',
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
  const h = Number(hourStr) % 24;
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}
