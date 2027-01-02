import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addDaysToDateKey,
  buildPlannedDatesPatch,
  computeBucketFromTime,
  currentPeriodBucketId,
  daysBetweenDateKeys,
  formatDueCountdown,
  getDueAlertBadgeLabel,
  getDueAlertTasks,
  getTaskPlannedDates,
  isTaskPlannedOnDate,
  pickPrimaryPlannedDate,
  resolveDayMode,
  resolveEventBucket,
  resolveTaskBucket,
  taipeiDateKey,
  taipeiMinutesFromDate,
  timeStringToMinutes,
} from '../shared/plannerLogic.js';

test('timeStringToMinutes parses valid 24h HH:MM strings and rejects invalid inputs', () => {
  assert.equal(timeStringToMinutes('00:00'), 0);
  assert.equal(timeStringToMinutes('05:00'), 300);
  assert.equal(timeStringToMinutes('12:30'), 750);
  assert.equal(timeStringToMinutes('23:59'), 1439);

  for (const invalid of ['', '5:00', '24:00', '12:60', 'abc', null, undefined]) {
    assert.equal(timeStringToMinutes(invalid), null);
  }
});

test('computeBucketFromTime classifies morning, afternoon, evening, and unassigned boundaries', () => {
  const cases = [
    ['00:00', 'evening'],
    ['04:59', 'evening'],
    ['05:00', 'morning'],
    ['11:59', 'morning'],
    ['12:00', 'afternoon'],
    ['17:59', 'afternoon'],
    ['18:00', 'evening'],
    ['23:59', 'evening'],
    ['', 'unassigned'],
    ['25:00', 'unassigned'],
    [null, 'unassigned'],
  ];

  for (const [input, expected] of cases) {
    assert.equal(computeBucketFromTime(input), expected, `time ${String(input)}`);
  }
});

test('currentPeriodBucketId maps UTC instants to Asia/Taipei morning/afternoon/evening boundaries', () => {
  // Taipei = UTC+8: 20:59 UTC == 04:59 TPE, 21:00 UTC == 05:00 TPE
  assert.equal(taipeiMinutesFromDate(new Date('2026-12-19T20:59:00Z')), 4 * 60 + 59);
  assert.equal(currentPeriodBucketId(new Date('2026-12-19T20:59:00Z')), 'evening');
  assert.equal(currentPeriodBucketId(new Date('2026-12-19T21:00:00Z')), 'morning');

  // 03:59 UTC == 11:59 TPE, 04:00 UTC == 12:00 TPE
  assert.equal(currentPeriodBucketId(new Date('2026-12-20T03:59:00Z')), 'morning');
  assert.equal(currentPeriodBucketId(new Date('2026-12-20T04:00:00Z')), 'afternoon');

  // 09:59 UTC == 17:59 TPE, 10:00 UTC == 18:00 TPE
  assert.equal(currentPeriodBucketId(new Date('2026-12-20T09:59:00Z')), 'afternoon');
  assert.equal(currentPeriodBucketId(new Date('2026-12-20T10:00:00Z')), 'evening');
});

test('resolveTaskBucket honors explicit timeBucket and falls back to reminderTime', () => {
  assert.equal(resolveTaskBucket(null), 'unassigned');
  assert.equal(resolveTaskBucket({}), 'unassigned');
  assert.equal(resolveTaskBucket({ timeBucket: 'unassigned', reminderTime: '09:00' }), 'unassigned');
  assert.equal(resolveTaskBucket({ timeBucket: 'afternoon', reminderTime: '09:00' }), 'afternoon');
  assert.equal(resolveTaskBucket({ timeBucket: 'invalid', reminderTime: '09:00' }), 'morning');
  assert.equal(resolveTaskBucket({ reminderTime: '14:30' }), 'afternoon');
  assert.equal(resolveTaskBucket({ reminderTime: '01:15' }), 'evening');
});

test('resolveEventBucket defaults allDay or untimed events to morning', () => {
  assert.equal(resolveEventBucket(null), 'morning');
  assert.equal(resolveEventBucket({ allDay: true, startTime: '19:00' }), 'morning');
  assert.equal(resolveEventBucket({ startTime: '13:00' }), 'afternoon');
  assert.equal(resolveEventBucket({ time: '20:30' }), 'evening');
  assert.equal(resolveEventBucket({ startTime: '' }), 'morning');
});

test('getDueAlertTasks surfaces overdue, D-0, and D-1 tasks not planned today', () => {
  const todayKey = '2026-12-20';
  const tasks = [
    { id: 'overdue', status: 'pending', dueDate: '2026-12-18' },
    { id: 'd0', status: 'pending', dueDate: '2026-12-20' },
    { id: 'd1', status: 'in_progress', dueDate: '2026-12-21', plannedDate: '2026-12-19' },
    { id: 'd2', status: 'pending', dueDate: '2026-12-22' },
    { id: 'done', status: 'done', dueDate: '2026-12-20' },
    { id: 'planned-today-single', status: 'pending', dueDate: '2026-12-20', plannedDate: '2026-12-20' },
    { id: 'planned-today-multi', status: 'pending', dueDate: '2026-12-21', plannedDates: ['2026-12-19', '2026-12-20'] },
    { id: 'no-due', status: 'pending', dueDate: null },
    { id: 'bad-due', status: 'pending', dueDate: 'not-a-date' },
  ];

  const surfaced = getDueAlertTasks(tasks, todayKey);
  assert.deepEqual(
    surfaced.map((t) => t.id),
    ['overdue', 'd0', 'd1'],
  );
});

test('getDueAlertBadgeLabel and formatDueCountdown render D-1, D-0, overdue, and urgent boundaries', () => {
  const todayKey = '2026-12-20';

  assert.equal(getDueAlertBadgeLabel(-2), '已逾期 2 天');
  assert.equal(getDueAlertBadgeLabel(0), '今天截止');
  assert.equal(getDueAlertBadgeLabel(1), '明天截止');

  assert.deepEqual(formatDueCountdown('2026-12-18', todayKey), {
    text: '已逾期 2 天 · 12/18',
    urgent: true,
    diff: -2,
  });
  assert.deepEqual(formatDueCountdown('2026-12-20', todayKey), {
    text: '今天截止 · 12/20',
    urgent: true,
    diff: 0,
  });
  assert.deepEqual(formatDueCountdown('2026-12-21', todayKey), {
    text: '剩 1 天 · 12/21 截止',
    urgent: true,
    diff: 1,
  });
  assert.deepEqual(formatDueCountdown('2026-12-23', todayKey), {
    text: '剩 3 天 · 12/23 截止',
    urgent: true,
    diff: 3,
  });
  assert.deepEqual(formatDueCountdown('2026-12-24', todayKey), {
    text: '剩 4 天 · 12/24 截止',
    urgent: false,
    diff: 4,
  });
  assert.equal(formatDueCountdown('', todayKey), null);
  assert.equal(formatDueCountdown('invalid', todayKey), null);
});

test('taipeiDateKey handles UTC+8 cross-day, month-end, leap-year, and year-end boundaries', () => {
  // Year-end rollover: 15:59:59Z = 23:59:59 TPE, 16:00:00Z = 00:00:00 next day TPE
  assert.equal(taipeiDateKey(new Date('2026-12-31T15:59:59Z')), '2026-12-31');
  assert.equal(taipeiDateKey(new Date('2026-12-31T16:00:00Z')), '2027-01-01');

  // Leap year vs non-leap year February boundary
  assert.equal(taipeiDateKey(new Date('2024-02-28T16:00:00Z')), '2024-02-29');
  assert.equal(taipeiDateKey(new Date('2026-02-28T16:00:00Z')), '2026-03-01');
});

test('addDaysToDateKey and daysBetweenDateKeys handle cross-month, leap, and year-end transitions', () => {
  assert.equal(addDaysToDateKey('2026-12-31', 1), '2027-01-01');
  assert.equal(addDaysToDateKey('2027-01-01', -1), '2026-12-31');
  assert.equal(addDaysToDateKey('2024-02-28', 1), '2024-02-29');
  assert.equal(addDaysToDateKey('2026-02-28', 1), '2026-03-01');
  assert.equal(addDaysToDateKey('2026-01-31', 1), '2026-02-01');

  assert.equal(daysBetweenDateKeys('2026-12-31', '2027-01-01'), 1);
  assert.equal(daysBetweenDateKeys('2027-01-01', '2026-12-31'), -1);
  assert.equal(daysBetweenDateKeys('2024-02-28', '2024-03-01'), 2);
  assert.equal(daysBetweenDateKeys('2026-02-28', '2026-03-01'), 1);
  assert.equal(daysBetweenDateKeys('', '2026-12-20'), null);
});

test('D-1/D-0 surfacing and planned-date helpers work across year-end and month-end boundaries', () => {
  const yearEndTasks = [
    { id: 'ny-d1', status: 'pending', dueDate: '2027-01-01' },
    { id: 'ny-d2', status: 'pending', dueDate: '2027-01-02' },
  ];
  assert.deepEqual(
    getDueAlertTasks(yearEndTasks, '2026-12-31').map((t) => t.id),
    ['ny-d1'],
  );

  const monthEndTasks = [
    { id: 'feb-d1', status: 'pending', dueDate: '2026-02-01' },
    { id: 'feb-d2', status: 'pending', dueDate: '2026-02-02' },
  ];
  assert.deepEqual(
    getDueAlertTasks(monthEndTasks, '2026-01-31').map((t) => t.id),
    ['feb-d1'],
  );

  const task = { plannedDate: '2026-12-31', plannedDates: ['2027-01-01', '2026-12-31', 'invalid'] };
  assert.deepEqual(getTaskPlannedDates(task), ['2026-12-31', '2027-01-01']);
  assert.equal(isTaskPlannedOnDate(task, '2027-01-01'), true);
  assert.equal(isTaskPlannedOnDate(task, '2027-01-02'), false);
  assert.equal(pickPrimaryPlannedDate(['2026-12-30', '2027-01-02'], '2026-12-31'), '2027-01-02');
  assert.deepEqual(buildPlannedDatesPatch(['2027-01-01', '2026-12-31', '2026-12-31', 'bad'], '2026-12-31'), {
    plannedDates: ['2026-12-31', '2027-01-01'],
    plannedDate: '2026-12-31',
  });

  assert.equal(resolveDayMode('2026-12-30', '2026-12-31'), 'history');
  assert.equal(resolveDayMode('2026-12-31', '2026-12-31'), 'today');
  assert.equal(resolveDayMode('2027-01-01', '2026-12-31'), 'future');
});
