import {
  auth,
  functionsClient,
  getRedirectResult,
  googleProvider,
  httpsCallable,
  onAuthStateChanged,
  onSnapshot,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  userDoc,
} from '../shared/firebase.js';
import {
  addDaysToDateKey,
  currentTaipeiClock,
  currentTimeBucket,
  daysBetweenDateKeys,
  formatFullDateLabel,
  formatShortDate,
  getMonthGridDates,
  getWeekDates,
  makeDateKey,
  parseDateKey,
  taipeiDateKey,
} from '../shared/dates.js';
import {
  createMinoStore,
  DEFAULT_EVENT_CATEGORIES,
  DEFAULT_EXAM_CATEGORY_ID,
} from './store.js';
import { createCrossDayDragController } from './drag.js';
import { createWhiteboardController } from './whiteboard.js';

const BUCKET_META = [
  { key: 'unassigned', label: '待排時段', sub: '尚未分早／中／晚' },
  { key: 'morning', label: '早 · 上午', sub: '06:00 – 12:00' },
  { key: 'afternoon', label: '中 · 下午', sub: '12:00 – 18:00' },
  { key: 'evening', label: '晚 · 晚上', sub: '18:00 – 24:00' },
];

const BUCKET_SHORT_LABELS = {
  unassigned: '',
  morning: '早',
  afternoon: '中',
  evening: '晚',
};

// ===================== DOM REFS =====================
const el = {
  clock: document.querySelector('#mino-clock'),
  authStatus: document.querySelector('#auth-status'),
  demoBadge: document.querySelector('#demo-badge'),
  userName: document.querySelector('#user-name'),
  googleLoginBtn: document.querySelector('#google-login-btn'),
  demoExitBtn: document.querySelector('#demo-exit-btn'),
  signOutBtn: document.querySelector('#sign-out-btn'),
  welcomeGate: document.querySelector('#welcome-gate'),
  welcomeGoogleBtn: document.querySelector('#welcome-google-btn'),
  welcomeDemoBtn: document.querySelector('#welcome-demo-btn'),
  dashboard: document.querySelector('#mino-dashboard'),
  mobileToggles: document.querySelector('#mobile-toggles'),
  mobileOpenLeft: document.querySelector('#mobile-open-left'),
  mobileOpenRight: document.querySelector('#mobile-open-right'),
  mobileOpenWb: document.querySelector('#mobile-open-whiteboard'),
  leftDrawer: document.querySelector('#left-drawer'),
  rightDrawer: document.querySelector('#right-drawer'),
  drawerBackdrop: document.querySelector('#mobile-drawer-backdrop'),

  // Calendar
  calendarTitle: document.querySelector('#calendar-title'),
  calendarModeChip: document.querySelector('#calendar-mode-chip'),
  calPrevBtn: document.querySelector('#cal-prev-btn'),
  calTodayBtn: document.querySelector('#cal-today-btn'),
  calNextBtn: document.querySelector('#cal-next-btn'),
  calExpandBtn: document.querySelector('#cal-expand-btn'),
  calExpandLabel: document.querySelector('#cal-expand-label'),
  calExpandIcon: document.querySelector('#cal-expand-icon'),
  calGcalSyncBtn: document.querySelector('#cal-gcal-sync-btn'),
  calGcalSettingsBtn: document.querySelector('#cal-gcal-settings-btn'),
  calAddEventBtn: document.querySelector('#cal-add-event-btn'),
  focusBanner: document.querySelector('#focus-banner'),
  focusBannerDot: document.querySelector('#focus-banner-dot'),
  focusBannerText: document.querySelector('#focus-banner-text'),
  clearFocusBtn: document.querySelector('#clear-focus-btn'),
  calendarCells: document.querySelector('#calendar-cells'),

  // Whiteboard
  wbMount: document.querySelector('#whiteboard-mount'),
  wbModal: document.querySelector('#whiteboard-modal'),
  wbModalMount: document.querySelector('#whiteboard-modal-mount'),
  wbExpandBtn: document.querySelector('#wb-expand-btn'),
  wbModalCloseBtn: document.querySelector('#wb-modal-close-btn'),
  wbSaveStatus: document.querySelector('#wb-save-status'),

  // Drag Banner
  dragBanner: document.querySelector('#drag-status-banner'),
  dragBannerText: document.querySelector('#drag-status-text'),

  // Left Sidebar
  categoriesContainer: document.querySelector('#categories-container'),
  openAddCategoryBtn: document.querySelector('#open-add-category-btn'),

  // Center Timeline
  selectedDayRelBadge: document.querySelector('#selected-day-rel-badge'),
  selectedDayLabel: document.querySelector('#selected-day-label'),
  timelineCountPill: document.querySelector('#timeline-count-pill'),
  timelineToggleBucketsBtn: document.querySelector('#timeline-toggle-buckets-btn'),
  timelineToggleDoneBtn: document.querySelector('#timeline-toggle-done-btn'),
  timelineAddEventBtn: document.querySelector('#timeline-add-event-btn'),
  timelineQuickForm: document.querySelector('#timeline-quick-form'),
  timelineQuickInput: document.querySelector('#timeline-quick-input'),
  timelineQuickEstimate: document.querySelector('#timeline-quick-estimate'),
  timelineQuickBucket: document.querySelector('#timeline-quick-bucket'),
  dayTimelineBuckets: document.querySelector('#day-timeline-buckets'),

  // Right Misc
  miscCountPill: document.querySelector('#misc-count-pill'),
  miscQuickForm: document.querySelector('#misc-quick-form'),
  miscQuickInput: document.querySelector('#misc-quick-input'),
  miscList: document.querySelector('#misc-list'),
  miscEmpty: document.querySelector('#misc-empty'),
  miscCompletedDetails: document.querySelector('#misc-completed-details'),
  miscCompletedCount: document.querySelector('#misc-completed-count'),
  miscCompletedList: document.querySelector('#misc-completed-list'),

  // Modals
  categoryModal: document.querySelector('#category-modal'),
  categoryForm: document.querySelector('#category-form'),
  catNameInput: document.querySelector('#cat-name-input'),
  catColorInput: document.querySelector('#cat-color-input'),

  examModal: document.querySelector('#exam-modal'),
  examModalTitle: document.querySelector('#exam-modal-title'),
  examForm: document.querySelector('#exam-form'),
  examIdInput: document.querySelector('#exam-id-input'),
  examCategoryIdInput: document.querySelector('#exam-category-id-input'),
  examTitleInput: document.querySelector('#exam-title-input'),
  examRangeInput: document.querySelector('#exam-range-input'),
  examDateInput: document.querySelector('#exam-date-input'),
  examColorInput: document.querySelector('#exam-color-input'),
  examChaptersField: document.querySelector('#exam-initial-chapters-field'),
  examChaptersInput: document.querySelector('#exam-chapters-input'),
  examDeleteBtn: document.querySelector('#exam-delete-btn'),

  eventModal: document.querySelector('#event-modal'),
  eventModalTitle: document.querySelector('#event-modal-title'),
  eventForm: document.querySelector('#event-form'),
  eventIdInput: document.querySelector('#event-id-input'),
  eventNameInput: document.querySelector('#event-name-input'),
  eventDateInput: document.querySelector('#event-date-input'),
  eventCategoryInput: document.querySelector('#event-category-input'),
  eventCategoryColorInput: document.querySelector('#event-category-color-input'),
  eventAddCatBtn: document.querySelector('#event-add-cat-btn'),
  eventNewCatRow: document.querySelector('#event-new-cat-row'),
  eventNewCatName: document.querySelector('#event-new-cat-name'),
  eventNewCatConfirm: document.querySelector('#event-new-cat-confirm'),
  eventNewCatCancel: document.querySelector('#event-new-cat-cancel'),
  eventAllDayInput: document.querySelector('#event-allday-input'),
  eventTimeRow: document.querySelector('#event-time-row'),
  eventStartInput: document.querySelector('#event-start-input'),
  eventEndInput: document.querySelector('#event-end-input'),
  eventNoteInput: document.querySelector('#event-note-input'),
  eventDeleteBtn: document.querySelector('#event-delete-btn'),

  taskModal: document.querySelector('#task-modal'),
  taskForm: document.querySelector('#task-form'),
  taskIdInput: document.querySelector('#task-id-input'),
  taskNameInput: document.querySelector('#task-name-input'),
  taskDateInput: document.querySelector('#task-date-input'),
  taskBucketInput: document.querySelector('#task-bucket-input'),
  taskDueInput: document.querySelector('#task-due-input'),
  taskEstimateInput: document.querySelector('#task-estimate-input'),
  taskEstimatePresets: document.querySelector('#task-estimate-presets'),
  taskNoteInput: document.querySelector('#task-note-input'),
  taskDeleteBtn: document.querySelector('#task-delete-btn'),

  // Google Calendar Sync Modal
  gcalModal: document.querySelector('#gcal-settings-modal'),
  gcalStatusText: document.querySelector('#gcal-sync-status-text'),
  gcalCalendarList: document.querySelector('#gcal-calendar-list'),
  gcalFeedback: document.querySelector('#gcal-sync-feedback'),
  gcalDisconnectBtn: document.querySelector('#gcal-disconnect-btn'),
  gcalSaveAndSyncBtn: document.querySelector('#gcal-save-and-sync-btn'),
};

// ===================== UI STATE =====================
const ui = {
  selectedDateKey: taipeiDateKey(),
  calendarMode: 'week', // 'week' | 'month'
  calendarAnchorDateKey: taipeiDateKey(),
  focusedExamId: null,
  expandedExamIds: new Set(['exam-heat']),
  showCompletedInTimeline: false,
  showTimeBuckets: (() => {
    try { return window.localStorage.getItem('minoShowTimeBuckets') === '1'; } catch { return false; }
  })(),
  openDrawer: null, // null | 'left' | 'right'
  whiteboardLoadedOnce: false,
};

let appData = {
  mode: 'idle',
  uid: null,
  categories: [],
  exams: [],
  tasks: [],
  events: [],
  eventCategories: [],
  whiteboard: { mode: 'text', text: '', strokes: [] },
};

let lastSyncedWbJson = '';

// ===================== STORE & CONTROLLERS =====================
const store = createMinoStore((nextState) => {
  appData = nextState;

  // If currently focused exam was deleted or archived, clear focus
  if (ui.focusedExamId) {
    const focused = appData.exams.find((e) => e.id === ui.focusedExamId);
    if (!focused || focused.status === 'archived') {
      ui.focusedExamId = null;
    }
  }

  // Sync whiteboard data only when initial/remote payload actually differs AND user isn't mid-edit
  if (whiteboard && appData.mode !== 'idle') {
    const incomingJson = JSON.stringify(appData.whiteboard || {});
    if (incomingJson !== lastSyncedWbJson) {
      if (!ui.whiteboardLoadedOnce || !whiteboard.hasPendingChanges()) {
        const currentJson = JSON.stringify(whiteboard.getData());
        if (!ui.whiteboardLoadedOnce || incomingJson !== currentJson) {
          whiteboard.setData(appData.whiteboard);
        }
        lastSyncedWbJson = incomingJson;
        ui.whiteboardLoadedOnce = true;
      }
    }
  } else if (appData.mode === 'idle') {
    lastSyncedWbJson = '';
    ui.whiteboardLoadedOnce = false;
  }

  renderAll();
});

const whiteboard = createWhiteboardController(el.wbMount, {
  onSave: async (wbData) => {
    lastSyncedWbJson = JSON.stringify(wbData);
    await store.saveWhiteboard(wbData);
  },
  onStatusChange: (statusText) => {
    if (el.wbSaveStatus) el.wbSaveStatus.textContent = statusText;
  },
});

const wbPanelEl = document.querySelector('#whiteboard-panel');
const wbFabBtn = document.querySelector('#wb-floating-launcher');
const wbCloseBtn = document.querySelector('#wb-close-btn');
const wbSaveNowBtn = document.querySelector('#wb-save-now-btn');

function setFloatingWhiteboardOpen(open) {
  if (!wbPanelEl) return;
  if (!open && whiteboard.hasPendingChanges()) {
    whiteboard.saveNow?.();
  }
  wbPanelEl.hidden = !open;
  if (wbFabBtn) {
    wbFabBtn.setAttribute('aria-expanded', String(open));
    wbFabBtn.classList.toggle('is-open', open);
  }
  if (open) {
    window.requestAnimationFrame(() => whiteboard.resize());
  }
}

wbFabBtn?.addEventListener('click', () => {
  setFloatingWhiteboardOpen(Boolean(wbPanelEl?.hidden));
});
wbCloseBtn?.addEventListener('click', () => setFloatingWhiteboardOpen(false));
wbSaveNowBtn?.addEventListener('click', () => whiteboard.saveNow?.());
el.timelineToggleBucketsBtn?.addEventListener('click', () => {
  ui.showTimeBuckets = !ui.showTimeBuckets;
  try {
    window.localStorage.setItem('minoShowTimeBuckets', ui.showTimeBuckets ? '1' : '0');
  } catch {
    // ignore storage errors
  }
  renderAll();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && wbPanelEl && !wbPanelEl.hidden) {
    setFloatingWhiteboardOpen(false);
  }
});

async function resolveDraggedTaskId(rawId) {
  if (!rawId) return null;
  if (rawId.startsWith('__exam__:')) {
    const examId = rawId.slice('__exam__:'.length);
    return store.ensureParentScheduleTask(examId);
  }
  return rawId;
}

const dragController = createCrossDayDragController({
  calendarContainer: el.calendarCells,
  timelineContainer: el.dayTimelineBuckets,
  getSelectedDate: () => ui.selectedDateKey,
  onDwellSwitchDate: (dateKey) => {
    selectDate(dateKey, false);
  },
  onDropToDate: async (rawTaskId, dateKey) => {
    const taskId = await resolveDraggedTaskId(rawTaskId);
    if (!taskId) return;
    await store.scheduleTask(taskId, dateKey, 'unassigned', null);
    selectDate(dateKey, true);
  },
  onDropToSlot: async ({ taskId: rawTaskId, bucket, afterEventId, targetCardId, position }) => {
    const taskId = await resolveDraggedTaskId(rawTaskId);
    if (!taskId) return;
    // Gather existing visible tasks currently residing in this exact slot (excluding moved task)
    const slotEl = el.dayTimelineBuckets.querySelector(
      `.timeline-slot[data-bucket="${CSS.escape(bucket)}"][data-after-event-id="${CSS.escape(afterEventId || '')}"]`,
    );
    const currentIds = slotEl
      ? [...slotEl.querySelectorAll('.tl-card[data-drag-task-id]')]
        .map((node) => node.dataset.dragTaskId)
        .filter((id) => id && id !== taskId && id !== rawTaskId)
      : [];

    let insertIdx = currentIds.length;
    if (position === 'start') {
      insertIdx = 0;
    } else if (targetCardId && currentIds.includes(targetCardId)) {
      const idx = currentIds.indexOf(targetCardId);
      insertIdx = position === 'before' ? idx : idx + 1;
    }
    const orderedSiblingIds = [...currentIds];
    orderedSiblingIds.splice(insertIdx, 0, taskId);

    // If completed tasks are currently hidden in timeline, append any hidden done tasks
    // belonging to this exact slot so their timelineOrder stays cleanly sequential!
    if (!ui.showCompletedInTimeline) {
      const hiddenDoneInSlot = appData.tasks
        .filter((t) => (
          t.status === 'done'
          && t.plannedDate === ui.selectedDateKey
          && (t.timeBucket || 'unassigned') === bucket
          && (t.timelineAfterEventId || '') === (afterEventId || '')
          && !orderedSiblingIds.includes(t.id)
        ))
        .sort((a, b) => (a.timelineOrder ?? 9999) - (b.timelineOrder ?? 9999))
        .map((t) => t.id);
      orderedSiblingIds.push(...hiddenDoneInSlot);
    }

    await store.placeTaskInSlot({
      taskId,
      plannedDate: ui.selectedDateKey,
      timeBucket: bucket,
      afterEventId: afterEventId || '',
      orderedSiblingIds,
    });
  },
  onDragStateChange: (active, text, isWarning = false) => {
    el.dragBanner.hidden = !active;
    el.dragBanner.classList.toggle('is-warning', Boolean(active && isWarning));
    if (active && text) el.dragBannerText.textContent = text;
  },
  onRequestCloseDrawers: () => {
    closeMobileDrawers();
  },
});

// ===================== HELPERS =====================
function updateClock() {
  if (el.clock) el.clock.textContent = currentTaipeiClock();
}
updateClock();
window.setInterval(updateClock, 15000);

function getExamById(examId) {
  if (!examId) return null;
  return appData.exams.find((e) => e.id === examId) || null;
}

function getChaptersForExam(examId) {
  return appData.tasks
    .filter((t) => t.examId === examId && !t.isParentSchedule)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
}

function getParentScheduleTask(examId) {
  return appData.tasks.find((t) => t.examId === examId && t.isParentSchedule) || null;
}

function compareByDeadline(aDate, bDate, aOrder = 999, bOrder = 999) {
  const aHas = Boolean(aDate);
  const bHas = Boolean(bDate);
  if (aHas && bHas) {
    const cmp = aDate.localeCompare(bDate);
    if (cmp !== 0) return cmp;
  } else if (aHas !== bHas) {
    return aHas ? -1 : 1;
  }
  return (aOrder ?? 999) - (bOrder ?? 999);
}

function getSimpleCategoryTasks(categoryId) {
  return appData.tasks.filter((t) => !t.examId && t.categoryId === categoryId);
}

function getMiscTasks() {
  return appData.tasks.filter((t) => {
    if (t.examId || t.categoryId) return false;
    if (t._fromStandard) return true;
    return t.minoBucket === 'misc' || !t.plannedDate;
  });
}

function getActiveEventCategoryNames() {
  const saved = Array.isArray(appData.eventCategories) ? appData.eventCategories : [];
  const deleted = new Set(saved.filter((c) => c.deleted === true).map((c) => c.name));
  const names = [
    ...DEFAULT_EVENT_CATEGORIES.filter((name) => !deleted.has(name)),
    ...saved.filter((c) => c.name && !c.deleted).map((c) => c.name),
    ...appData.events
      .map((ev) => String(ev.category || '').trim())
      .filter((name) => name && !deleted.has(name)),
  ];
  return [...new Set(names)];
}

function refreshEventCategorySelect(selectedName = '') {
  if (!el.eventCategoryInput) return;
  const names = getActiveEventCategoryNames();
  const currentVal = selectedName || el.eventCategoryInput.value || names[0] || '其他';
  el.eventCategoryInput.replaceChildren(...names.map((name) => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    return opt;
  }));
  el.eventCategoryInput.value = names.includes(currentVal) ? currentVal : (names[0] || '其他');
  if (el.eventCategoryColorInput) {
    el.eventCategoryColorInput.value = store.resolveEventCategoryColor(el.eventCategoryInput.value);
  }
}

function selectDate(dateKey, syncAnchor = true) {
  ui.selectedDateKey = dateKey;
  if (syncAnchor) {
    ui.calendarAnchorDateKey = dateKey;
  }
  renderCalendar();
  renderTimeline();
}

function formatCountdownBadge(examDate) {
  if (!examDate) return '';
  const diff = daysBetweenDateKeys(taipeiDateKey(), examDate);
  if (diff === null) return '';
  const short = formatShortDate(examDate);
  if (diff < 0) return `${short}（已過 ${Math.abs(diff)} 天）`;
  if (diff === 0) return `${short}（今天考！）`;
  return `${short} · D-${diff}`;
}

function relativeDayLabel(dateKey) {
  const diff = daysBetweenDateKeys(taipeiDateKey(), dateKey);
  if (diff === 0) return '今天';
  if (diff === 1) return '明天';
  if (diff === -1) return '昨天';
  if (diff > 1) return `${diff} 天後`;
  return `${Math.abs(diff)} 天前`;
}

function eventBucket(evt) {
  if (evt.allDay || !evt.startTime) return 'unassigned';
  const hour = Number(String(evt.startTime).split(':')[0]);
  if (Number.isNaN(hour)) return 'unassigned';
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

function parseTimeToMinutes(timeStr) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(timeStr || '')) return null;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

function computeGapMinutes(prevEvent, nextEvent) {
  if (!prevEvent || !nextEvent || prevEvent.allDay || nextEvent.allDay) return null;
  const prevEnd = parseTimeToMinutes(prevEvent.endTime);
  const nextStart = parseTimeToMinutes(nextEvent.startTime);
  if (prevEnd === null || nextStart === null) return null;
  return Math.max(0, nextStart - prevEnd);
}

function formatDurationLabel(minutes) {
  const m = Number(minutes);
  if (!Number.isFinite(m) || m <= 0) return '';
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem ? `${h}h ${rem}m` : `${h}h`;
  }
  return `${m}m`;
}

// ===================== MOBILE DRAWERS =====================
let lastDrawerTriggerEl = null;

function syncMobileDrawerInert() {
  const isMobile = window.matchMedia('(max-width: 960px)').matches;
  el.leftDrawer.inert = isMobile && ui.openDrawer !== 'left';
  el.rightDrawer.inert = isMobile && ui.openDrawer !== 'right';
}

function openMobileDrawer(side) {
  const prevSide = ui.openDrawer;
  if (side && !prevSide) {
    lastDrawerTriggerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }
  ui.openDrawer = side;
  el.leftDrawer.classList.toggle('is-open', side === 'left');
  el.rightDrawer.classList.toggle('is-open', side === 'right');
  el.drawerBackdrop.hidden = !side;
  el.mobileOpenLeft.setAttribute('aria-expanded', String(side === 'left'));
  el.mobileOpenRight.setAttribute('aria-expanded', String(side === 'right'));
  syncMobileDrawerInert();

  if (side === 'left') {
    el.leftDrawer.querySelector('button, input, [tabindex]')?.focus();
  } else if (side === 'right') {
    el.rightDrawer.querySelector('button, input, [tabindex]')?.focus();
  } else if (prevSide && lastDrawerTriggerEl) {
    lastDrawerTriggerEl.focus();
    lastDrawerTriggerEl = null;
  }
}

function closeMobileDrawers() {
  if (!ui.openDrawer) return;
  openMobileDrawer(null);
}

window.addEventListener('resize', syncMobileDrawerInert);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.openDrawer) {
    e.preventDefault();
    closeMobileDrawers();
  }
});
syncMobileDrawerInert();

// ===================== RENDER: CALENDAR =====================
function renderCalendar() {
  const todayKey = taipeiDateKey();
  const focusedExam = getExamById(ui.focusedExamId);
  const anchorDate = parseDateKey(ui.calendarAnchorDateKey);
  const year = anchorDate.getUTCFullYear();
  const monthIndex = anchorDate.getUTCMonth();

  // Header title & mode state
  const isMonth = ui.calendarMode === 'month';
  el.calendarTitle.textContent = `${year} 年 ${monthIndex + 1} 月`;
  el.calendarModeChip.textContent = isMonth ? '30 天月曆' : '7 天週檢視';
  el.calExpandBtn.setAttribute('aria-expanded', String(isMonth));
  el.calExpandLabel.textContent = isMonth ? '收合為 7 天' : '展開 30 天';
  el.calExpandIcon.textContent = isMonth ? '▴' : '▾';
  el.calendarCells.classList.toggle('is-month-mode', isMonth);
  el.calendarCells.classList.toggle('is-week-mode', !isMonth);

  // Focus banner
  if (focusedExam) {
    el.focusBanner.hidden = false;
    el.focusBannerDot.style.background = focusedExam.color || '#a78bfa';
    const scheduledCount = appData.tasks.filter((t) => t.examId === focusedExam.id && t.plannedDate).length;
    const examDatePart = focusedExam.examDate ? `・考試日 ${formatShortDate(focusedExam.examDate)}` : '';
    el.focusBannerText.textContent = `聚焦「${focusedExam.title}」：已排 ${scheduledCount} 個讀書日${examDatePart}（其他行程已淡化）`;
  } else {
    el.focusBanner.hidden = true;
  }

  // Build date cells
  const cells = isMonth
    ? getMonthGridDates(year, monthIndex)
    : getWeekDates(ui.calendarAnchorDateKey).map((dateKey) => ({
      dateKey,
      day: parseDateKey(dateKey).getUTCDate(),
      isOutsideMonth: false,
    }));

  // Pre-index active exams & tasks by date
  const activeExams = appData.exams.filter((e) => e.status !== 'archived');
  const activeExamMap = new Map(activeExams.map((e) => [e.id, e]));

  el.calendarCells.replaceChildren();

  cells.forEach(({ dateKey, day, isOutsideMonth }) => {
    const dayExams = activeExams.filter((e) => e.examDate === dateKey);
    const dayEvents = appData.events.filter((ev) => ev.date === dateKey);
    const dayTasks = appData.tasks.filter((t) => {
      if (t.plannedDate !== dateKey) return false;
      if (t.examId && !activeExamMap.has(t.examId)) return false;
      return true;
    });
    const dayStudyTasks = dayTasks.filter((t) => Boolean(t.examId));
    const dayOtherTasks = dayTasks.filter((t) => !t.examId);

    // Focus logic
    let isFocusedMatch = false;
    let isDimmed = false;
    if (focusedExam) {
      const hasFocusedExamDay = focusedExam.examDate === dateKey;
      const hasFocusedChapter = dayStudyTasks.some((t) => t.examId === focusedExam.id);
      isFocusedMatch = hasFocusedExamDay || hasFocusedChapter;
      isDimmed = !isFocusedMatch;
    }

    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'cal-cell';
    cell.dataset.date = dateKey;
    cell.setAttribute('role', 'gridcell');
    cell.setAttribute('aria-selected', String(dateKey === ui.selectedDateKey));

    if (dateKey === todayKey) cell.classList.add('is-today');
    if (dateKey === ui.selectedDateKey) cell.classList.add('is-selected');
    if (isOutsideMonth) cell.classList.add('is-outside');
    if (isFocusedMatch) {
      cell.classList.add('is-focused-match');
      cell.style.setProperty('--focus-color', focusedExam.color || '#a78bfa');
    }
    if (isDimmed) cell.classList.add('is-dimmed');

    const topRow = document.createElement('div');
    topRow.className = 'cal-cell-top';
    const numEl = document.createElement('span');
    numEl.className = 'cal-cell-num';
    numEl.textContent = String(day);
    topRow.append(numEl);

    if (dayExams.length > 0) {
      const sortedDayExams = [...dayExams].sort((a, b) => {
        if (!focusedExam) return 0;
        return (b.id === focusedExam.id ? 1 : 0) - (a.id === focusedExam.id ? 1 : 0);
      });
      const flagWrap = document.createElement('div');
      flagWrap.className = 'cal-exam-flags';
      sortedDayExams.slice(0, 2).forEach((ex) => {
        const badge = document.createElement('span');
        badge.className = 'cal-exam-flag';
        badge.textContent = `考 ${ex.title}`;
        badge.style.setProperty('--tag-color', ex.color || '#a78bfa');
        if (focusedExam && ex.id !== focusedExam.id) badge.classList.add('is-dimmed');
        flagWrap.append(badge);
      });
      topRow.append(flagWrap);
    }
    cell.append(topRow);

    // Tags / preview chips: ALWAYS keep non-focused items visible (dimmed, NEVER hidden!)
    const tagsWrap = document.createElement('div');
    tagsWrap.className = 'cal-cell-tags';

    const toTimeSortMins = (timeStr, allDay = false, bucket = 'unassigned') => {
      if (allDay) return -1;
      if (typeof timeStr === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(timeStr)) {
        return Number(timeStr.slice(0, 2)) * 60 + Number(timeStr.slice(3, 5));
      }
      if (bucket === 'morning') return 540;
      if (bucket === 'afternoon') return 840;
      if (bucket === 'evening') return 1140;
      return 9999;
    };

    const chipEntries = [];
    dayStudyTasks.forEach((task) => {
      const ex = activeExamMap.get(task.examId);
      const baseLabel = task.isParentSchedule
        ? task.name
        : `${ex ? ex.title + ' ' : ''}${task.name}`;
      const chipLabel = task.reminderTime ? `${task.reminderTime} ${baseLabel}` : baseLabel;
      chipEntries.push({
        kind: 'study',
        label: chipLabel,
        color: ex?.color || '#a78bfa',
        done: task.status === 'done',
        dimmed: Boolean(focusedExam && task.examId !== focusedExam.id),
        focusedPriority: Boolean(focusedExam && task.examId === focusedExam.id) ? 0 : 1,
        sortMins: toTimeSortMins(task.reminderTime, false, task.timeBucket),
      });
    });

    dayEvents.forEach((ev) => {
      const prefix = ev.allDay ? '全天 ' : (ev.startTime ? `${ev.startTime} ` : '');
      chipEntries.push({
        kind: 'event',
        label: `${prefix}${ev.name}`,
        color: store.resolveEventCategoryColor(ev.category, ev.categoryColor),
        done: false,
        dimmed: Boolean(focusedExam),
        focusedPriority: 1,
        sortMins: toTimeSortMins(ev.startTime, ev.allDay),
      });
    });

    dayOtherTasks.forEach((t) => {
      const prefix = t.reminderTime ? `${t.reminderTime} ` : '';
      chipEntries.push({
        kind: 'misc',
        label: `${prefix}${t.name}`,
        color: '',
        done: t.status === 'done',
        dimmed: Boolean(focusedExam),
        focusedPriority: 1,
        sortMins: toTimeSortMins(t.reminderTime, false, t.timeBucket),
      });
    });

    chipEntries.sort((a, b) => a.focusedPriority - b.focusedPriority || a.sortMins - b.sortMins);

    const maxChips = isMonth ? 3 : 4;
    chipEntries.slice(0, maxChips).forEach((entry) => {
      const chip = document.createElement('span');
      chip.className = `cal-mini-chip is-${entry.kind}${entry.done ? ' is-done' : ''}${entry.dimmed ? ' is-dimmed' : ''}`;
      if (entry.color) chip.style.setProperty('--tag-color', entry.color);
      chip.textContent = entry.label;
      tagsWrap.append(chip);
    });

    if (chipEntries.length > maxChips) {
      const more = document.createElement('span');
      more.className = `cal-mini-more${focusedExam && !chipEntries.slice(maxChips).some((e) => !e.dimmed) ? ' is-dimmed' : ''}`;
      more.textContent = `+${chipEntries.length - maxChips} 項`;
      tagsWrap.append(more);
    }

    if (tagsWrap.childElementCount > 0) {
      cell.append(tagsWrap);
    }

    // Compact dots indicator at bottom
    const dots = document.createElement('div');
    dots.className = 'cal-dots';
    if (dayExams.length > 0) {
      const d = document.createElement('span');
      d.className = 'cal-dot is-exam-day';
      dots.append(d);
    }
    if (dayStudyTasks.length > 0) {
      const d = document.createElement('span');
      d.className = 'cal-dot is-study';
      if (isFocusedMatch && focusedExam) d.style.background = focusedExam.color;
      dots.append(d);
    }
    if (dayEvents.length > 0) {
      const d = document.createElement('span');
      d.className = `cal-dot is-event${focusedExam ? ' is-dimmed' : ''}`;
      dots.append(d);
    }
    if (dayOtherTasks.length > 0) {
      const d = document.createElement('span');
      d.className = `cal-dot is-misc${focusedExam ? ' is-dimmed' : ''}`;
      dots.append(d);
    }
    cell.append(dots);

    cell.addEventListener('click', () => {
      if (dragController.wasRecentlyDragging()) return;
      selectDate(dateKey, false);
    });

    el.calendarCells.append(cell);
  });
}

// ===================== RENDER: LEFT CATEGORIES & EXAMS =====================
function renderCategories() {
  el.categoriesContainer.replaceChildren();

  appData.categories.forEach((cat) => {
    const section = document.createElement('section');
    section.className = 'cat-section';
    section.style.setProperty('--cat-color', cat.color || '#a78bfa');

    // Category Header
    const head = document.createElement('div');
    head.className = 'cat-header';

    const titleCluster = document.createElement('div');
    titleCluster.className = 'cat-title-cluster';
    const dot = document.createElement('span');
    dot.className = 'cat-dot';
    dot.style.background = cat.color || '#a78bfa';
    const title = document.createElement('h3');
    title.className = 'cat-title';
    title.textContent = cat.name;
    titleCluster.append(dot, title);

    const actions = document.createElement('div');
    actions.className = 'cat-header-actions';

    if (cat.type === 'structured') {
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'mino-chip-btn is-xs';
      addBtn.textContent = '＋ 新增';
      addBtn.title = `在「${cat.name}」新增項目`;
      addBtn.addEventListener('click', () => openExamModal({ categoryId: cat.id }));
      actions.append(addBtn);
    }

    if (!cat.isSystem) {
      const delCatBtn = document.createElement('button');
      delCatBtn.type = 'button';
      delCatBtn.className = 'mino-icon-mini';
      delCatBtn.textContent = '×';
      delCatBtn.title = `刪除「${cat.name}」分類`;
      delCatBtn.addEventListener('click', async () => {
        if (window.confirm(`確定刪除「${cat.name}」分類與裡面的項目嗎？`)) {
          await store.deleteCategory(cat.id);
        }
      });
      actions.append(delCatBtn);
    }

    head.append(titleCluster, actions);
    section.append(head);

    if (cat.type === 'structured') {
      renderStructuredCategoryBody(section, cat);
    } else {
      renderSimpleCategoryBody(section, cat);
    }

    el.categoriesContainer.append(section);
  });
}

function renderStructuredCategoryBody(section, cat) {
  const catExams = appData.exams.filter((e) => e.categoryId === cat.id);
  const activeExams = catExams
    .filter((e) => e.status !== 'archived')
    .sort((a, b) => compareByDeadline(a.examDate, b.examDate, a.order, b.order));
  const archivedExams = catExams
    .filter((e) => e.status === 'archived')
    .sort((a, b) => compareByDeadline(a.examDate, b.examDate, a.order, b.order));

  const list = document.createElement('div');
  list.className = 'exam-list';

  activeExams.forEach((exam) => {
    const chapters = getChaptersForExam(exam.id);
    const hasChapters = chapters.length > 0;
    const parentTask = hasChapters ? null : getParentScheduleTask(exam.id);
    const doneChapters = chapters.filter((c) => c.status === 'done').length;
    const isExpanded = ui.expandedExamIds.has(exam.id);
    const isFocused = ui.focusedExamId === exam.id;

    const item = document.createElement('article');
    item.className = 'exam-item';
    item.style.setProperty('--exam-color', exam.color || cat.color || '#a78bfa');
    if (isFocused) item.classList.add('is-focused');
    if (isExpanded) item.classList.add('is-expanded');
    if (!hasChapters) item.classList.add('is-parent-draggable');

    // Exam Main Row (directly draggable when there are no child chapters!)
    const row = document.createElement('div');
    row.className = 'exam-row';
    if (!hasChapters) {
      row.draggable = true;
      row.dataset.dragTaskId = parentTask ? parentTask.id : `__exam__:${exam.id}`;
      row.dataset.dragLabel = exam.title;
      row.dataset.dragMinutes = String(parentTask?.estimatedMinutes || 0);
    }

    const parentHandle = !hasChapters ? document.createElement('span') : null;
    if (parentHandle) {
      parentHandle.className = 'drag-handle';
      parentHandle.textContent = '⋮⋮';
      parentHandle.title = '拖曳排程';
    }

    // Exam Completion Checkbox (completing archives exam + hides chapters)
    const check = document.createElement('button');
    check.type = 'button';
    check.className = 'mino-check';
    check.setAttribute('aria-label', `標記「${exam.title}」為已完成`);
    check.addEventListener('click', async (e) => {
      e.stopPropagation();
      await store.toggleExamComplete(exam);
    });

    // Expand / Collapse Chevron
    const chevronBtn = document.createElement('button');
    chevronBtn.type = 'button';
    chevronBtn.className = 'exam-expand-btn';
    chevronBtn.textContent = isExpanded ? '▾' : '▸';
    chevronBtn.setAttribute('aria-expanded', String(isExpanded));
    chevronBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (ui.expandedExamIds.has(exam.id)) ui.expandedExamIds.delete(exam.id);
      else ui.expandedExamIds.add(exam.id);
      renderCategories();
    });

    // Main clickable area: toggles Calendar Focus Highlight AND expands in-place
    // Use div[role=button] so HTML5 drag on parent .exam-row works smoothly anywhere on the block!
    const mainBtn = document.createElement('div');
    mainBtn.className = 'exam-main-btn';
    mainBtn.setAttribute('role', 'button');
    mainBtn.tabIndex = 0;

    const titleLine = document.createElement('div');
    titleLine.className = 'exam-title-line';
    const colorBar = document.createElement('span');
    colorBar.className = 'exam-color-pill';
    colorBar.style.background = exam.color || '#a78bfa';
    const titleSpan = document.createElement('span');
    titleSpan.className = 'exam-title';
    titleSpan.textContent = exam.title;
    titleLine.append(colorBar, titleSpan);

    if (exam.rangeLabel) {
      const rangeSpan = document.createElement('span');
      rangeSpan.className = 'exam-range';
      rangeSpan.textContent = `(${exam.rangeLabel})`;
      titleLine.append(rangeSpan);
    }

    const metaLine = document.createElement('div');
    metaLine.className = 'exam-meta-line';
    if (exam.examDate) {
      const dateBadge = document.createElement('span');
      dateBadge.className = 'exam-date-badge';
      dateBadge.textContent = formatCountdownBadge(exam.examDate);
      metaLine.append(dateBadge);
    }
    if (hasChapters) {
      const prog = document.createElement('span');
      prog.className = 'exam-progress-mini';
      prog.textContent = `${doneChapters}/${chapters.length} 章`;
      metaLine.append(prog);
    } else if (parentTask?.plannedDate) {
      const bLabel = BUCKET_SHORT_LABELS[parentTask.timeBucket] || '';
      const schedPill = document.createElement('span');
      schedPill.className = 'chapter-date-pill is-scheduled is-inline-meta';
      schedPill.textContent = `${formatShortDate(parentTask.plannedDate)}${bLabel ? ' ' + bLabel : ''}`;
      metaLine.append(schedPill);
    }

    mainBtn.append(titleLine);
    if (metaLine.childElementCount > 0) mainBtn.append(metaLine);
    mainBtn.addEventListener('click', () => {
      if (dragController.wasRecentlyDragging()) return;
      if (ui.focusedExamId === exam.id) {
        ui.focusedExamId = null;
      } else {
        ui.focusedExamId = exam.id;
        if (hasChapters) ui.expandedExamIds.add(exam.id);
      }
      renderCalendar();
      renderCategories();
      renderTimeline();
    });
    mainBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        mainBtn.click();
      }
    });

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'mino-icon-mini exam-edit-btn';
    editBtn.textContent = '✎';
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openExamModal({ exam });
    });

    row.append(...(parentHandle ? [parentHandle] : []), check, chevronBtn, mainBtn, editBtn);
    item.append(row);

    // In-place Expanded Chapter Tree
    if (isExpanded) {
      const tree = document.createElement('div');
      tree.className = 'chapter-tree';

      chapters.forEach((ch) => {
        const chRow = document.createElement('div');
        chRow.className = `chapter-row${ch.status === 'done' ? ' is-done' : ''}`;
        chRow.draggable = true;
        chRow.dataset.dragTaskId = ch.id;
        chRow.dataset.dragLabel = `${exam.title} · ${ch.name}`;
        chRow.dataset.dragMinutes = String(ch.estimatedMinutes || 0);

        const handle = document.createElement('span');
        handle.className = 'drag-handle';
        handle.textContent = '⋮⋮';

        const chCheck = document.createElement('button');
        chCheck.type = 'button';
        chCheck.className = `mino-check is-sm${ch.status === 'done' ? ' is-done' : ''}`;
        chCheck.textContent = ch.status === 'done' ? '✓' : '';
        chCheck.setAttribute('aria-label', ch.status === 'done' ? `取消完成 ${ch.name}` : `完成 ${ch.name}`);
        chCheck.addEventListener('click', async (e) => {
          e.stopPropagation();
          await store.toggleTaskDone(ch);
        });

        const chTitle = document.createElement('span');
        chTitle.className = 'chapter-title';
        chTitle.textContent = ch.name;
        chTitle.addEventListener('click', () => {
          if (dragController.wasRecentlyDragging()) return;
          openTaskModal(ch);
        });

        // Live Calendar-Linked Date Pill
        const datePill = document.createElement('button');
        datePill.type = 'button';
        datePill.className = `chapter-date-pill ${ch.plannedDate ? 'is-scheduled' : 'is-unscheduled'}`;
        if (ch.plannedDate) {
          const bLabel = BUCKET_SHORT_LABELS[ch.timeBucket] || '';
          datePill.textContent = `${formatShortDate(ch.plannedDate)}${bLabel ? ' ' + bLabel : ''}`;
          datePill.addEventListener('click', (e) => {
            e.stopPropagation();
            selectDate(ch.plannedDate, true);
            closeMobileDrawers();
          });
        } else {
          datePill.textContent = '+ 排入';
          datePill.addEventListener('click', async (e) => {
            e.stopPropagation();
            await store.scheduleTask(ch.id, ui.selectedDateKey, 'unassigned');
          });
        }

        const chDur = ch.estimatedMinutes > 0 ? document.createElement('span') : null;
        if (chDur) {
          chDur.className = 'chapter-dur-pill';
          chDur.textContent = formatDurationLabel(ch.estimatedMinutes);
        }

        const delChBtn = document.createElement('button');
        delChBtn.type = 'button';
        delChBtn.className = 'mino-icon-mini chapter-del-btn';
        delChBtn.textContent = '×';
        delChBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          await store.deleteTask(ch.id);
        });

        chRow.append(handle, chCheck, chTitle, ...(chDur ? [chDur] : []), datePill, delChBtn);
        tree.append(chRow);
      });

      // Inline Quick Add Chapter Form
      const addChForm = document.createElement('form');
      addChForm.className = 'chapter-add-form';
      const chInput = document.createElement('input');
      chInput.type = 'text';
      chInput.maxLength = 80;
      chInput.placeholder = '新增子項目';
      chInput.required = true;
      const chSubmit = document.createElement('button');
      chSubmit.type = 'submit';
      chSubmit.textContent = '＋';
      chSubmit.setAttribute('aria-label', '新增子項目');
      addChForm.append(chInput, chSubmit);
      addChForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const val = chInput.value.trim();
        if (!val) return;
        chInput.value = '';
        await store.addTask({
          name: val,
          examId: exam.id,
          categoryId: cat.id,
          isChapter: true,
          minoBucket: 'category',
        });
      });

      tree.append(addChForm);
      item.append(tree);
    }

    list.append(item);
  });

  section.append(list);

  // Archived / Completed Exams section
  if (archivedExams.length > 0) {
    const details = document.createElement('details');
    details.className = 'mino-archived-details';
    const summary = document.createElement('summary');
    summary.innerHTML = `已完成／已考完 <span>${archivedExams.length}</span>`;
    details.append(summary);

    const archList = document.createElement('div');
    archList.className = 'archived-exam-list';
    archivedExams.forEach((exam) => {
      const archRow = document.createElement('div');
      archRow.className = 'archived-exam-row';

      const restoreBtn = document.createElement('button');
      restoreBtn.type = 'button';
      restoreBtn.className = 'mino-check is-done is-sm';
      restoreBtn.textContent = '✓';
      restoreBtn.title = '取消打勾以還原至進行中';
      restoreBtn.addEventListener('click', async () => {
        await store.toggleExamComplete(exam);
      });

      const name = document.createElement('span');
      name.className = 'archived-exam-name';
      name.textContent = `${exam.title}${exam.examDate ? ` (${formatShortDate(exam.examDate)})` : ''}`;

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'mino-icon-mini';
      delBtn.textContent = '×';
      delBtn.title = '永久刪除';
      delBtn.addEventListener('click', async () => {
        if (window.confirm(`確定永久刪除「${exam.title}」與其章節紀錄嗎？`)) {
          await store.deleteExam(exam.id);
        }
      });

      archRow.append(restoreBtn, name, delBtn);
      archList.append(archRow);
    });
    details.append(archList);
    section.append(details);
  }
}

function renderSimpleCategoryBody(section, cat) {
  const catTasks = getSimpleCategoryTasks(cat.id);
  const active = catTasks
    .filter((t) => t.status !== 'done')
    .sort((a, b) => compareByDeadline(a.dueDate || a.plannedDate, b.dueDate || b.plannedDate, a.order, b.order));
  const done = catTasks.filter((t) => t.status === 'done');

  const form = document.createElement('form');
  form.className = 'chapter-add-form is-simple-cat';
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = 100;
  input.placeholder = '新增項目';
  input.required = true;
  const btn = document.createElement('button');
  btn.type = 'submit';
  btn.textContent = '＋';
  form.append(input, btn);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = input.value.trim();
    if (!val) return;
    input.value = '';
    await store.addTask({
      name: val,
      categoryId: cat.id,
      isChapter: false,
      minoBucket: 'category',
    });
  });
  section.append(form);

  const list = document.createElement('div');
  list.className = 'simple-task-list';
  active.forEach((task) => {
    list.append(buildFlatSidebarTaskRow(task, cat.color));
  });
  section.append(list);

  if (done.length > 0) {
    const details = document.createElement('details');
    details.className = 'mino-archived-details';
    const summary = document.createElement('summary');
    summary.innerHTML = `已完成 <span>${done.length}</span>`;
    details.append(summary);
    const doneList = document.createElement('div');
    doneList.className = 'simple-task-list';
    [...done].sort((a, b) => getCompletedSortMs(b) - getCompletedSortMs(a)).forEach((task) => doneList.append(buildFlatSidebarTaskRow(task, cat.color)));
    details.append(doneList);
    section.append(details);
  }
}

function buildFlatSidebarTaskRow(task, accentColor = '#76bcb5') {
  const row = document.createElement('div');
  row.className = `simple-task-row${task.status === 'done' ? ' is-done' : ''}`;
  row.draggable = true;
  row.dataset.dragTaskId = task.id;
  row.dataset.dragLabel = task.name;
  row.dataset.dragMinutes = String(task.estimatedMinutes || 0);
  row.style.setProperty('--row-accent', accentColor);

  const handle = document.createElement('span');
  handle.className = 'drag-handle';
  handle.textContent = '⋮⋮';

  const check = document.createElement('button');
  check.type = 'button';
  check.className = `mino-check is-sm${task.status === 'done' ? ' is-done' : ''}`;
  check.textContent = task.status === 'done' ? '✓' : '';
  check.addEventListener('click', async (e) => {
    e.stopPropagation();
    await store.toggleTaskDone(task);
  });

  const title = document.createElement('span');
  title.className = 'chapter-title';
  title.textContent = task.name;
  title.addEventListener('click', () => {
    if (dragController.wasRecentlyDragging()) return;
    openTaskModal(task);
  });

  const pill = document.createElement('button');
  pill.type = 'button';
  pill.className = `chapter-date-pill ${task.plannedDate ? 'is-scheduled' : 'is-unscheduled'}`;
  if (task.plannedDate) {
    pill.textContent = formatShortDate(task.plannedDate);
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      selectDate(task.plannedDate, true);
      closeMobileDrawers();
    });
  } else {
    pill.textContent = '+ 排入';
    pill.addEventListener('click', async (e) => {
      e.stopPropagation();
      await store.scheduleTask(task.id, ui.selectedDateKey, 'unassigned');
    });
  }

  const dueTag = task.dueDate ? document.createElement('span') : null;
  if (dueTag) {
    dueTag.className = 'simple-due-pill';
    dueTag.textContent = `${formatShortDate(task.dueDate)} 截`;
  }

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'mino-icon-mini chapter-del-btn';
  delBtn.textContent = '×';
  delBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    await store.deleteTask(task.id);
  });

  row.append(handle, check, title, ...(dueTag ? [dueTag] : []), pill, delBtn);
  return row;
}

// ===================== RENDER: CENTER DAY TIMELINE =====================
function renderTimeline() {
  const dateKey = ui.selectedDateKey;
  const isToday = dateKey === taipeiDateKey();
  const activePeriod = isToday ? currentTimeBucket() : null;
  const focusedExam = getExamById(ui.focusedExamId);
  const activeExamMap = new Map(
    appData.exams.filter((e) => e.status !== 'archived').map((e) => [e.id, e]),
  );

  el.selectedDayRelBadge.textContent = relativeDayLabel(dateKey);
  el.selectedDayLabel.textContent = formatFullDateLabel(dateKey);

  // Filter items for selected date (all-day first, then strictly chronological by startTime)
  const eventSortMinutes = (ev) => {
    if (ev.allDay) return -1;
    if (typeof ev.startTime === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(ev.startTime)) {
      return Number(ev.startTime.slice(0, 2)) * 60 + Number(ev.startTime.slice(3, 5));
    }
    return 9999;
  };
  const dayEvents = appData.events
    .filter((ev) => ev.date === dateKey)
    .sort((a, b) => eventSortMinutes(a) - eventSortMinutes(b) || (a.name || '').localeCompare(b.name || ''));

  const dayExamMilestones = appData.exams.filter(
    (ex) => ex.status !== 'archived' && ex.examDate === dateKey,
  );

  const dayTasksAll = appData.tasks.filter((t) => {
    if (t.plannedDate !== dateKey) return false;
    if (t.examId && !activeExamMap.has(t.examId)) return false;
    return true;
  });

  const visibleTasks = ui.showCompletedInTimeline
    ? dayTasksAll
    : dayTasksAll.filter((t) => t.status !== 'done');

  const totalCount = dayEvents.length + dayTasksAll.length + dayExamMilestones.length;
  el.timelineCountPill.textContent = `${totalCount} 項安排`;
  el.timelineToggleDoneBtn.textContent = ui.showCompletedInTimeline ? '隱藏已完成' : '顯示已完成';
  el.timelineToggleDoneBtn.setAttribute('aria-pressed', String(ui.showCompletedInTimeline));
  if (el.timelineToggleBucketsBtn) {
    el.timelineToggleBucketsBtn.textContent = ui.showTimeBuckets ? '早中晚：開' : '早中晚：關';
    el.timelineToggleBucketsBtn.setAttribute('aria-pressed', String(ui.showTimeBuckets));
    el.timelineToggleBucketsBtn.classList.toggle('is-accent', ui.showTimeBuckets);
  }
  if (el.timelineQuickBucket) {
    el.timelineQuickBucket.hidden = !ui.showTimeBuckets;
    if (!ui.showTimeBuckets) el.timelineQuickBucket.value = 'unassigned';
  }

  el.dayTimelineBuckets.replaceChildren();

  // Exam Day Milestone Banner inside Timeline if today is an exam day!
  if (dayExamMilestones.length > 0) {
    const milestoneStrip = document.createElement('div');
    milestoneStrip.className = 'timeline-exam-milestones';
    dayExamMilestones.forEach((ex) => {
      const chip = document.createElement('div');
      chip.className = 'timeline-exam-banner';
      chip.style.setProperty('--exam-color', ex.color || '#a78bfa');
      if (focusedExam && focusedExam.id !== ex.id) chip.classList.add('is-dimmed');
      chip.innerHTML = `<span class="exam-banner-tag">考試日</span><strong>${escapeHtml(ex.title)}</strong>${ex.rangeLabel ? `<span class="exam-banner-range">(${escapeHtml(ex.rangeLabel)})</span>` : ''}`;
      milestoneStrip.append(chip);
    });
    el.dayTimelineBuckets.append(milestoneStrip);
  }

  const bucketsToRender = ui.showTimeBuckets
    ? BUCKET_META
    : [{ key: 'unassigned', label: '當日時間線', sub: '統一顯示', isUnified: true }];

  bucketsToRender.forEach(({ key, label, sub, isUnified }) => {
    const bucketEvents = isUnified ? dayEvents : dayEvents.filter((ev) => eventBucket(ev) === key);
    const bucketTasks = isUnified ? visibleTasks : visibleTasks.filter((t) => (t.timeBucket || 'unassigned') === key);
    const bucketTotalMinutes = bucketTasks.reduce(
      (sum, t) => sum + (Number.isFinite(t.estimatedMinutes) && t.estimatedMinutes > 0 ? t.estimatedMinutes : 0),
      0,
    );

    const section = document.createElement('section');
    section.className = 'timeline-bucket';
    section.dataset.bucket = key;
    if (activePeriod === key) section.classList.add('is-active-period');

    const head = document.createElement('div');
    head.className = 'bucket-head';
    const durBadgeHtml = bucketTotalMinutes > 0
      ? `<span class="bucket-dur-pill">估時 ${formatDurationLabel(bucketTotalMinutes)}</span>`
      : '';
    head.innerHTML = `
      <div class="bucket-head-left">
        <h3 class="bucket-title">${label}</h3>
        <span class="bucket-sub">${sub}</span>
      </div>
      <div class="bucket-head-right">
        ${durBadgeHtml}
        <span class="bucket-count">${bucketEvents.length + bucketTasks.length}</span>
      </div>
    `;
    section.append(head);

    const body = document.createElement('div');
    body.className = 'bucket-body';

    // Partition bucket into interleaved slots around fixed events so users can
    // drag & sort tasks before, BETWEEN, or after multiple events in the same period!
    const validEventIds = new Set(bucketEvents.map((ev) => ev.id));
    const fallbackSlotKey = bucketEvents.length > 0 ? bucketEvents[bucketEvents.length - 1].id : '';
    const slotTasksMap = new Map();
    slotTasksMap.set('', []);
    bucketEvents.forEach((ev) => slotTasksMap.set(ev.id, []));

    const taskTimeMinutes = (task) => {
      if (typeof task.reminderTime === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(task.reminderTime)) {
        return Number(task.reminderTime.slice(0, 2)) * 60 + Number(task.reminderTime.slice(3, 5));
      }
      return null;
    };

    bucketTasks.forEach((task) => {
      const rawAfter = task.timelineAfterEventId || '';
      let targetSlotKey;
      if (validEventIds.has(rawAfter)) {
        targetSlotKey = rawAfter;
      } else if (task.timelineAfterEventId === '' && bucketEvents.length > 0) {
        targetSlotKey = '';
      } else {
        const tMins = taskTimeMinutes(task);
        if (tMins !== null && bucketEvents.length > 0) {
          // Place timed task chronologically right after the last event that starts <= tMins
          let chosen = '';
          for (const ev of bucketEvents) {
            const eMins = eventSortMinutes(ev);
            if (eMins <= tMins) chosen = ev.id;
            else break;
          }
          targetSlotKey = chosen;
        } else {
          targetSlotKey = fallbackSlotKey;
        }
      }
      slotTasksMap.get(targetSlotKey).push(task);
    });

    // Sort tasks inside each slot by reminderTime first, then timelineOrder
    slotTasksMap.forEach((list) => {
      list.sort((a, b) => {
        const ta = taskTimeMinutes(a);
        const tb = taskTimeMinutes(b);
        if (ta !== null && tb !== null && ta !== tb) return ta - tb;
        if (ta !== null && tb === null) return -1;
        if (ta === null && tb !== null) return 1;
        const ao = Number.isFinite(a.timelineOrder) ? a.timelineOrder : 9999;
        const bo = Number.isFinite(b.timelineOrder) ? b.timelineOrder : 9999;
        return ao - bo || (a.order ?? 9999) - (b.order ?? 9999);
      });
    });

    function buildTimelineTaskCard(task) {
      const exam = task.examId ? activeExamMap.get(task.examId) : null;
      const cat = task.categoryId ? appData.categories.find((c) => c.id === task.categoryId) : null;
      const isDone = task.status === 'done';
      const isDimmed = Boolean(focusedExam && task.examId !== focusedExam.id);

      const card = document.createElement('article');
      card.className = `tl-card${isDone ? ' is-done' : ''}${exam ? ' is-chapter' : ''}${isDimmed ? ' is-dimmed' : ''}`;
      card.draggable = true;
      card.dataset.dragTaskId = task.id;
      card.dataset.dragLabel = exam ? `${exam.title} · ${task.name}` : task.name;
      card.dataset.dragMinutes = String(task.estimatedMinutes || 0);
      if (exam) card.style.setProperty('--card-accent', exam.color || '#a78bfa');
      else if (cat) card.style.setProperty('--card-accent', cat.color || '#76bcb5');

      const handle = document.createElement('span');
      handle.className = 'drag-handle';
      handle.textContent = '⋮⋮';
      handle.title = '拖曳調整順序／空檔，或拖至上方日曆換日';

      const check = document.createElement('button');
      check.type = 'button';
      check.className = `mino-check${isDone ? ' is-done' : ''}`;
      check.textContent = isDone ? '✓' : '';
      check.setAttribute('aria-label', isDone ? `取消完成 ${task.name}` : `完成 ${task.name}`);
      check.addEventListener('click', async (e) => {
        e.stopPropagation();
        await store.toggleTaskDone(task);
      });

      const swipeTrack = document.createElement('div');
      swipeTrack.className = 'mino-swipe-track';

      const copy = document.createElement('div');
      copy.className = 'tl-card-body mino-swipe-main';

      const titleRow = document.createElement('div');
      titleRow.className = 'tl-card-title-row';

      let subjectBadge = null;
      if (exam && !task.isParentSchedule) {
        subjectBadge = document.createElement('span');
        subjectBadge.className = 'tl-subject-badge';
        subjectBadge.style.setProperty('--badge-color', exam.color || '#a78bfa');
        subjectBadge.textContent = exam.title;
      } else if (cat && !exam) {
        subjectBadge = document.createElement('span');
        subjectBadge.className = 'tl-subject-badge';
        subjectBadge.style.setProperty('--badge-color', cat.color || '#76bcb5');
        subjectBadge.textContent = cat.name;
      } else if (task.minoBucket === 'misc') {
        subjectBadge = document.createElement('span');
        subjectBadge.className = 'tl-subject-badge is-misc-badge';
        subjectBadge.textContent = '雜事';
      }

      const nameEl = document.createElement('span');
      nameEl.className = 'tl-card-title';
      nameEl.textContent = task.name;
      titleRow.append(nameEl);

      copy.append(titleRow);

      if (task.note) {
        const noteEl = document.createElement('p');
        noteEl.className = 'tl-card-note';
        noteEl.textContent = task.note;
        copy.append(noteEl);
      }

      const swipeCue = document.createElement('span');
      swipeCue.className = 'mino-swipe-cue';
      swipeCue.setAttribute('aria-hidden', 'true');
      swipeCue.textContent = '‹';

      const mainWrap = document.createElement('div');
      mainWrap.className = 'mino-swipe-main-wrap';
      mainWrap.append(copy, swipeCue);

      // Estimated duration pill (clickable to quick-edit duration)
      const durBtn = document.createElement('button');
      durBtn.type = 'button';
      const hasEstimate = Number.isFinite(task.estimatedMinutes) && task.estimatedMinutes > 0;
      durBtn.className = `tl-duration-pill${hasEstimate ? '' : ' is-unset'}`;
      durBtn.textContent = hasEstimate ? `⏱ ${formatDurationLabel(task.estimatedMinutes)}` : '+ 估時';
      durBtn.title = hasEstimate ? `預估進行 ${task.estimatedMinutes} 分鐘（點擊修改）` : '設定預估進行時間';
      durBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openTaskModal(task, true);
      });

      const pillsWrap = document.createElement('div');
      pillsWrap.className = 'mino-swipe-pills';
      if (subjectBadge) pillsWrap.append(subjectBadge);
      pillsWrap.append(durBtn);

      const actions = document.createElement('div');
      actions.className = 'tl-card-actions';

      const unscheduleBtn = document.createElement('button');
      unscheduleBtn.type = 'button';
      unscheduleBtn.className = 'mino-icon-mini';
      unscheduleBtn.textContent = '↩';
      unscheduleBtn.title = '移出這一天（保留原待辦／章節）';
      unscheduleBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        await store.scheduleTask(task.id, '', 'unassigned', null);
      });

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'mino-icon-mini';
      editBtn.textContent = '✎';
      editBtn.title = '編輯';
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openTaskModal(task);
      });

      actions.append(unscheduleBtn, editBtn);

      const drawer = document.createElement('div');
      drawer.className = 'mino-swipe-drawer';
      drawer.append(pillsWrap, actions);

      swipeTrack.append(mainWrap, drawer);
      let lastScrollLeft = 0;
      swipeTrack.addEventListener('scroll', () => {
        const cur = swipeTrack.scrollLeft;
        if (Math.abs(cur - lastScrollLeft) > 2) card._lastSwipeAt = Date.now();
        lastScrollLeft = cur;
        card.classList.toggle('is-swiped', cur > 12);
      }, { passive: true });

      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        if (dragController.wasRecentlyDragging()) return;
        if (Date.now() - (card._lastSwipeAt || 0) < 280) return;
        if (swipeTrack.scrollLeft > 16) {
          swipeTrack.scrollTo({ left: 0, behavior: 'smooth' });
          return;
        }
        openTaskModal(task);
      });

      card.append(handle, check, swipeTrack);
      return card;
    }

    function buildSlotElement({ afterEventId, prevEvent, nextEvent, isOnlySlot }) {
      const slotTasks = slotTasksMap.get(afterEventId) || [];
      const gapMinutes = computeGapMinutes(prevEvent, nextEvent);
      const isBetweenEvents = gapMinutes !== null;

      const plannedMinutes = slotTasks.reduce(
        (sum, t) => sum + (Number.isFinite(t.estimatedMinutes) && t.estimatedMinutes > 0 ? t.estimatedMinutes : 0),
        0,
      );
      const unestimatedCount = slotTasks.filter(
        (t) => !(Number.isFinite(t.estimatedMinutes) && t.estimatedMinutes > 0),
      ).length;
      const isOverflowing = isBetweenEvents && plannedMinutes > gapMinutes;

      const slot = document.createElement('div');
      slot.className = 'timeline-slot';
      if (isBetweenEvents) slot.classList.add('is-inter-event');
      if (isOverflowing) slot.classList.add('is-overflowing');
      if (slotTasks.length === 0) slot.classList.add('is-empty');
      slot.dataset.bucket = key;
      slot.dataset.afterEventId = afterEventId;
      slot.dataset.usedMinutes = String(plannedMinutes);
      if (isBetweenEvents) {
        slot.dataset.gapMinutes = String(gapMinutes);
      }

      // Render Inter-Event Available Gap & Overflow Warning Bar!
      if (isBetweenEvents) {
        const gapBar = document.createElement('div');
        gapBar.className = `slot-gap-bar${isOverflowing ? ' is-overflowing' : (plannedMinutes > 0 ? ' is-fitted' : '')}`;
        const rangeText = `${prevEvent.endTime}–${nextEvent.startTime}`;
        const unestSuffix = unestimatedCount > 0 ? ` · 另有 ${unestimatedCount} 項未估時` : '';

        if (isOverflowing) {
          const over = plannedMinutes - gapMinutes;
          gapBar.innerHTML = `
            <span class="slot-gap-icon" aria-hidden="true">⚠</span>
            <span class="slot-gap-text">行程空檔 <strong>${gapMinutes} 分鐘</strong>（${rangeText}）· 已排 <strong>${plannedMinutes} 分鐘</strong>，<strong>超出 ${over} 分鐘</strong>${unestSuffix}</span>
          `;
        } else if (plannedMinutes > 0) {
          const remain = gapMinutes - plannedMinutes;
          gapBar.innerHTML = `
            <span class="slot-gap-icon" aria-hidden="true">⏱</span>
            <span class="slot-gap-text">行程空檔 <strong>${gapMinutes} 分鐘</strong>（${rangeText}）· 已排 ${plannedMinutes} 分鐘（剩 ${remain} 分鐘）${unestSuffix}</span>
          `;
        } else {
          gapBar.innerHTML = `
            <span class="slot-gap-icon" aria-hidden="true">⏱</span>
            <span class="slot-gap-text">空檔 <strong>${gapMinutes} 分鐘</strong>（${rangeText}）${unestSuffix}</span>
          `;
        }
        slot.append(gapBar);
      }

      // Render cards inside this slot
      slotTasks.forEach((task) => {
        slot.append(buildTimelineTaskCard(task));
      });

      return slot;
    }

    if (bucketEvents.length === 0) {
      body.append(buildSlotElement({
        afterEventId: '',
        prevEvent: null,
        nextEvent: null,
        isOnlySlot: true,
      }));
    } else {
      // Slot before first event
      body.append(buildSlotElement({
        afterEventId: '',
        prevEvent: null,
        nextEvent: bucketEvents[0],
        isOnlySlot: false,
      }));

      bucketEvents.forEach((ev, idx) => {
        const card = document.createElement('article');
        card.className = 'tl-event-card';
        const evtColor = store.resolveEventCategoryColor(ev.category, ev.categoryColor);
        card.style.setProperty('--evt-color', evtColor);
        if (focusedExam) card.classList.add('is-dimmed');

        const timeStr = ev.allDay
          ? '全天'
          : `${ev.startTime || ''}${ev.endTime ? `–${ev.endTime}` : ''}`;

        card.innerHTML = `
          <span class="tl-event-time">${escapeHtml(timeStr)}</span>
          <div class="tl-event-copy">
            <strong>${escapeHtml(ev.name)}</strong>
            ${ev.note ? `<small>${escapeHtml(ev.note)}</small>` : ''}
          </div>
          <span class="tl-event-cat">${escapeHtml(ev.category || '行程')}</span>
        `;
        card.addEventListener('click', () => openEventModal(ev));
        body.append(card);

        // Slot right after this event (and before next event if one exists!)
        body.append(buildSlotElement({
          afterEventId: ev.id,
          prevEvent: ev,
          nextEvent: bucketEvents[idx + 1] || null,
          isOnlySlot: false,
        }));
      });
    }

    section.append(body);
    el.dayTimelineBuckets.append(section);
  });
}

function toTimeMs(value) {
  if (!value) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') {
    return value.seconds * 1000 + Math.floor((value.nanoseconds || 0) / 1e6);
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function getCompletedSortMs(item) {
  return toTimeMs(item?.completedAt) || toTimeMs(item?.updatedAt) || toTimeMs(item?.createdAt);
}

// ===================== RENDER: RIGHT MISC =====================
function renderMisc() {
  const allMisc = getMiscTasks();
  const active = allMisc.filter((t) => t.status !== 'done');
  const done = allMisc
    .filter((t) => t.status === 'done')
    .sort((a, b) => getCompletedSortMs(b) - getCompletedSortMs(a));

  el.miscCountPill.textContent = String(active.length);
  el.miscList.replaceChildren();
  el.miscEmpty.hidden = active.length > 0;

  active.forEach((task) => el.miscList.append(buildMiscRow(task)));

  el.miscCompletedDetails.hidden = done.length === 0;
  el.miscCompletedCount.textContent = String(done.length);
  el.miscCompletedList.replaceChildren();
  done.forEach((task) => el.miscCompletedList.append(buildMiscRow(task)));
}

function buildMiscRow(task) {
  const isDone = task.status === 'done';
  const li = document.createElement('li');
  li.className = `misc-row${isDone ? ' is-done' : ''}`;
  li.draggable = true;
  li.dataset.dragTaskId = task.id;
  li.dataset.dragLabel = task.name;
  li.dataset.dragMinutes = String(task.estimatedMinutes || 0);

  const handle = document.createElement('span');
  handle.className = 'drag-handle';
  handle.textContent = '⋮⋮';

  const check = document.createElement('button');
  check.type = 'button';
  check.className = `mino-check is-sm${isDone ? ' is-done' : ''}`;
  check.textContent = isDone ? '✓' : '';
  check.addEventListener('click', async (e) => {
    e.stopPropagation();
    await store.toggleTaskDone(task);
  });

  const copy = document.createElement('div');
  copy.className = 'misc-row-copy';
  const title = document.createElement('span');
  title.className = 'misc-row-title';
  title.textContent = task.name;
  copy.append(title);

  if (task.plannedDate) {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'chapter-date-pill is-scheduled';
    const b = BUCKET_SHORT_LABELS[task.timeBucket] || '';
    pill.textContent = `${formatShortDate(task.plannedDate)}${b ? ' ' + b : ''}`;
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      selectDate(task.plannedDate, true);
      closeMobileDrawers();
    });
    copy.append(pill);
  }

  copy.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    if (dragController.wasRecentlyDragging()) return;
    openTaskModal(task);
  });

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'mino-icon-mini misc-row-del';
  delBtn.textContent = '×';
  delBtn.title = '刪除雜事';
  delBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    await store.deleteTask(task.id);
  });

  li.append(handle, check, copy, delBtn);
  return li;
}

function renderAll() {
  if (appData.mode === 'idle') return;
  renderCalendar();
  renderCategories();
  renderTimeline();
  renderMisc();
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// ===================== MODALS =====================
function bindColorSwatches(containerSelector, inputEl) {
  document.querySelectorAll(`${containerSelector} .mino-swatch`).forEach((btn) => {
    btn.addEventListener('click', () => {
      inputEl.value = btn.dataset.color;
    });
  });
}
bindColorSwatches('#cat-color-swatches', el.catColorInput);
bindColorSwatches('#exam-color-swatches', el.examColorInput);

document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const dlg = document.getElementById(btn.dataset.closeModal);
    dlg?.close();
  });
});

function openExamModal({ categoryId, exam = null }) {
  if (exam) {
    el.examModalTitle.textContent = '編輯項目與考試日期';
    el.examIdInput.value = exam.id;
    el.examCategoryIdInput.value = exam.categoryId;
    el.examTitleInput.value = exam.title || '';
    el.examRangeInput.value = exam.rangeLabel || '';
    el.examDateInput.value = exam.examDate || '';
    el.examColorInput.value = exam.color || '#a78bfa';
    el.examChaptersField.hidden = true;
    el.examDeleteBtn.hidden = false;
  } else {
    el.examModalTitle.textContent = '新增科目／進度項目';
    el.examIdInput.value = '';
    el.examCategoryIdInput.value = categoryId || DEFAULT_EXAM_CATEGORY_ID;
    el.examTitleInput.value = '';
    el.examRangeInput.value = '';
    el.examDateInput.value = '';
    el.examColorInput.value = '#a78bfa';
    el.examChaptersInput.value = '';
    el.examChaptersField.hidden = false;
    el.examDeleteBtn.hidden = true;
  }
  el.examModal.showModal();
  el.examTitleInput.focus();
}

function openEventModal(evt = null) {
  el.eventNewCatRow.hidden = true;
  el.eventNewCatName.value = '';
  if (evt) {
    el.eventModalTitle.textContent = '編輯固定行程';
    el.eventIdInput.value = evt.id;
    el.eventNameInput.value = evt.name || '';
    el.eventDateInput.value = evt.date || ui.selectedDateKey;
    refreshEventCategorySelect(evt.category || '課業');
    el.eventCategoryColorInput.value = store.resolveEventCategoryColor(evt.category || '課業', evt.categoryColor);
    el.eventAllDayInput.checked = Boolean(evt.allDay);
    el.eventTimeRow.hidden = Boolean(evt.allDay);
    el.eventStartInput.value = evt.startTime || '09:00';
    el.eventEndInput.value = evt.endTime || '10:00';
    el.eventNoteInput.value = evt.note || '';
    el.eventDeleteBtn.hidden = false;
  } else {
    el.eventModalTitle.textContent = '新增固定行程';
    el.eventIdInput.value = '';
    el.eventNameInput.value = '';
    el.eventDateInput.value = ui.selectedDateKey;
    refreshEventCategorySelect('課業');
    el.eventAllDayInput.checked = false;
    el.eventTimeRow.hidden = false;
    el.eventStartInput.value = '09:00';
    el.eventEndInput.value = '10:00';
    el.eventNoteInput.value = '';
    el.eventDeleteBtn.hidden = true;
  }
  el.eventModal.showModal();
  el.eventNameInput.focus();
}

function openTaskModal(task, focusEstimate = false) {
  el.taskIdInput.value = task.id;
  el.taskNameInput.value = task.name || '';
  el.taskDateInput.value = task.plannedDate || '';
  el.taskBucketInput.value = task.timeBucket || 'unassigned';
  el.taskDueInput.value = task.dueDate || '';
  el.taskEstimateInput.value = Number.isFinite(task.estimatedMinutes) && task.estimatedMinutes > 0
    ? String(task.estimatedMinutes)
    : '';
  el.taskNoteInput.value = task.note || '';
  el.taskModal.showModal();
  if (focusEstimate) el.taskEstimateInput.focus();
  else el.taskNameInput.focus();
}

// ===================== EVENT BINDINGS =====================
// Calendar controls
el.calPrevBtn.addEventListener('click', () => {
  if (ui.calendarMode === 'month') {
    const d = parseDateKey(ui.calendarAnchorDateKey);
    ui.calendarAnchorDateKey = makeDateKey(d.getUTCFullYear(), d.getUTCMonth() - 1, 1);
  } else {
    ui.calendarAnchorDateKey = addDaysToDateKey(ui.calendarAnchorDateKey, -7);
  }
  renderCalendar();
});

el.calNextBtn.addEventListener('click', () => {
  if (ui.calendarMode === 'month') {
    const d = parseDateKey(ui.calendarAnchorDateKey);
    ui.calendarAnchorDateKey = makeDateKey(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
  } else {
    ui.calendarAnchorDateKey = addDaysToDateKey(ui.calendarAnchorDateKey, 7);
  }
  renderCalendar();
});

el.calTodayBtn.addEventListener('click', () => {
  selectDate(taipeiDateKey(), true);
});

el.calExpandBtn.addEventListener('click', () => {
  ui.calendarMode = ui.calendarMode === 'week' ? 'month' : 'week';
  ui.calendarAnchorDateKey = ui.selectedDateKey;
  renderCalendar();
});

el.clearFocusBtn.addEventListener('click', () => {
  ui.focusedExamId = null;
  renderCalendar();
  renderCategories();
  renderTimeline();
});

el.calAddEventBtn.addEventListener('click', () => openEventModal(null));
el.timelineAddEventBtn.addEventListener('click', () => openEventModal(null));

// Timeline quick capture & completed toggle
el.timelineToggleDoneBtn.addEventListener('click', () => {
  ui.showCompletedInTimeline = !ui.showCompletedInTimeline;
  renderTimeline();
});

el.timelineQuickForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = el.timelineQuickInput.value.trim();
  if (!name) return;
  const bucket = el.timelineQuickBucket.value || 'unassigned';
  const estVal = el.timelineQuickEstimate?.value ? Number(el.timelineQuickEstimate.value) : null;
  el.timelineQuickInput.value = '';
  if (el.timelineQuickEstimate) el.timelineQuickEstimate.value = '';
  await store.addTask({
    name,
    plannedDate: ui.selectedDateKey,
    timeBucket: bucket,
    estimatedMinutes: Number.isFinite(estVal) && estVal > 0 ? estVal : null,
    minoBucket: 'misc',
  });
});

// Misc quick capture
el.miscQuickForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = el.miscQuickInput.value.trim();
  if (!name) return;
  el.miscQuickInput.value = '';
  await store.addTask({
    name,
    plannedDate: '',
    timeBucket: 'unassigned',
    minoBucket: 'misc',
  });
});

// Add Category Modal
el.openAddCategoryBtn.addEventListener('click', () => {
  el.catNameInput.value = '';
  el.catColorInput.value = '#76bcb5';
  el.categoryModal.showModal();
  el.catNameInput.focus();
});

el.categoryForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = el.catNameInput.value.trim();
  if (!name) return;
  const type = el.categoryForm.querySelector('input[name="cat-type"]:checked')?.value || 'simple';
  const color = el.catColorInput.value || '#76bcb5';
  await store.addCategory({ name, type, color });
  el.categoryModal.close();
});

// Exam Modal Submit / Delete
el.examForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const examId = el.examIdInput.value;
  const categoryId = el.examCategoryIdInput.value || DEFAULT_EXAM_CATEGORY_ID;
  const title = el.examTitleInput.value.trim();
  if (!title) return;
  const rangeLabel = el.examRangeInput.value.trim();
  const examDate = el.examDateInput.value || '';
  const color = el.examColorInput.value || '#a78bfa';

  if (examId) {
    await store.updateExam(examId, { title, rangeLabel, examDate, color });
  } else {
    const initialChapters = el.examChaptersInput.value
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const createdId = await store.addExam({
      categoryId,
      title,
      rangeLabel,
      examDate,
      color,
      initialChapters,
    });
    if (createdId) ui.expandedExamIds.add(createdId);
  }
  el.examModal.close();
});

el.examDeleteBtn.addEventListener('click', async () => {
  const examId = el.examIdInput.value;
  if (!examId) return;
  if (window.confirm('確定刪除此項目與其所有章節細項嗎？')) {
    await store.deleteExam(examId);
    el.examModal.close();
  }
});

// Event Modal: Category & Color Sync
el.eventCategoryInput.addEventListener('change', () => {
  el.eventCategoryColorInput.value = store.resolveEventCategoryColor(el.eventCategoryInput.value);
});

el.eventAddCatBtn.addEventListener('click', () => {
  el.eventNewCatRow.hidden = !el.eventNewCatRow.hidden;
  if (!el.eventNewCatRow.hidden) {
    el.eventNewCatName.value = '';
    el.eventNewCatName.focus();
  }
});

el.eventNewCatCancel.addEventListener('click', () => {
  el.eventNewCatRow.hidden = true;
  el.eventNewCatName.value = '';
});

el.eventNewCatConfirm.addEventListener('click', async () => {
  const newName = el.eventNewCatName.value.trim();
  if (!newName) return;
  const color = el.eventCategoryColorInput.value;
  await store.saveEventCategory(newName, color);
  refreshEventCategorySelect(newName);
  el.eventCategoryColorInput.value = color;
  el.eventNewCatRow.hidden = true;
  el.eventNewCatName.value = '';
});

el.eventAllDayInput.addEventListener('change', () => {
  el.eventTimeRow.hidden = el.eventAllDayInput.checked;
});

el.eventForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const eventId = el.eventIdInput.value;
  const pendingNewCat = !el.eventNewCatRow.hidden ? el.eventNewCatName.value.trim() : '';
  const chosenCategory = pendingNewCat || el.eventCategoryInput.value || '其他';
  const chosenColor = el.eventCategoryColorInput.value || store.resolveEventCategoryColor(chosenCategory);

  // Sync category color to shared `users/{uid}/categories` when creating a new category
  // or when user picked a different color than the current resolved color
  const existingColor = store.resolveEventCategoryColor(chosenCategory);
  if (pendingNewCat || chosenColor.toLowerCase() !== existingColor.toLowerCase()) {
    await store.saveEventCategory(chosenCategory, chosenColor);
  }

  const payload = {
    name: el.eventNameInput.value.trim(),
    date: el.eventDateInput.value,
    category: chosenCategory,
    categoryColor: chosenColor,
    allDay: el.eventAllDayInput.checked,
    startTime: el.eventAllDayInput.checked ? '' : el.eventStartInput.value,
    endTime: el.eventAllDayInput.checked ? '' : el.eventEndInput.value,
    note: el.eventNoteInput.value.trim(),
  };
  if (!payload.name || !payload.date) return;
  if (eventId) await store.updateEvent(eventId, payload);
  else await store.addEvent(payload);
  el.eventModal.close();
});

el.eventDeleteBtn.addEventListener('click', async () => {
  const eventId = el.eventIdInput.value;
  if (!eventId) return;
  await store.deleteEvent(eventId);
  el.eventModal.close();
});

// Task Estimate Presets
el.taskEstimatePresets?.querySelectorAll('button[data-minutes]').forEach((btn) => {
  btn.addEventListener('click', () => {
    el.taskEstimateInput.value = btn.dataset.minutes;
  });
});

// Task Edit Modal
el.taskForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const taskId = el.taskIdInput.value;
  if (!taskId) return;
  const plannedDate = el.taskDateInput.value || '';
  const timeBucket = plannedDate ? (el.taskBucketInput.value || 'unassigned') : 'unassigned';
  const estRaw = el.taskEstimateInput.value.trim();
  const estimatedMinutes = estRaw ? Number(estRaw) : null;
  await store.updateTask(taskId, {
    name: el.taskNameInput.value.trim(),
    plannedDate,
    dueDate: el.taskDueInput.value || '',
    timeBucket,
    timeBucketLockedByWeb: Boolean(plannedDate && timeBucket !== 'unassigned'),
    estimatedMinutes: Number.isFinite(estimatedMinutes) && estimatedMinutes > 0 ? estimatedMinutes : null,
    note: el.taskNoteInput.value.trim(),
  });
  el.taskModal.close();
});

el.taskDeleteBtn.addEventListener('click', async () => {
  const taskId = el.taskIdInput.value;
  if (!taskId) return;
  await store.deleteTask(taskId);
  el.taskModal.close();
});

// Whiteboard Expand / Collapse Modal
function openExpandedWhiteboard() {
  el.wbModal.showModal();
  whiteboard.attachTo(el.wbModalMount);
  window.requestAnimationFrame(() => whiteboard.resize());
}

function closeExpandedWhiteboard() {
  if (el.wbModal.open) el.wbModal.close();
  whiteboard.attachTo(el.wbMount);
  window.requestAnimationFrame(() => whiteboard.resize());
}

el.wbExpandBtn.addEventListener('click', openExpandedWhiteboard);
el.wbModalCloseBtn.addEventListener('click', closeExpandedWhiteboard);
el.wbModal.addEventListener('cancel', (e) => {
  e.preventDefault();
  closeExpandedWhiteboard();
});

// Mobile Drawer Toggles
el.mobileOpenLeft.addEventListener('click', () => {
  openMobileDrawer(ui.openDrawer === 'left' ? null : 'left');
});
el.mobileOpenRight.addEventListener('click', () => {
  openMobileDrawer(ui.openDrawer === 'right' ? null : 'right');
});
el.mobileOpenWb.addEventListener('click', () => {
  closeMobileDrawers();
  openExpandedWhiteboard();
});
el.drawerBackdrop.addEventListener('click', closeMobileDrawers);
document.querySelectorAll('[data-close-drawers]').forEach((btn) => {
  btn.addEventListener('click', closeMobileDrawers);
});

// ===================== AUTH & DEMO MODE =====================
function showWorkspaceUI({ isDemo, displayName }) {
  el.welcomeGate.hidden = true;
  el.dashboard.hidden = false;
  el.mobileToggles.hidden = false;
  el.googleLoginBtn.hidden = true;
  el.demoBadge.hidden = !isDemo;
  el.demoExitBtn.hidden = !isDemo;
  el.signOutBtn.hidden = isDemo;
  el.userName.hidden = isDemo || !displayName;
  el.userName.textContent = displayName || '';
  el.authStatus.textContent = isDemo ? '本機暫存' : '雲端即時同步';
  window.requestAnimationFrame(() => whiteboard.resize());
}

function showWelcomeUI(message = '請登入 Google 或先試用預覽模式') {
  el.welcomeGate.hidden = false;
  el.dashboard.hidden = true;
  el.mobileToggles.hidden = true;
  el.googleLoginBtn.hidden = false;
  el.demoBadge.hidden = true;
  el.demoExitBtn.hidden = true;
  el.signOutBtn.hidden = true;
  el.userName.hidden = true;
  el.authStatus.textContent = message;
  closeMobileDrawers();
}

async function handleGoogleLogin() {
  el.authStatus.textContent = '開啟 Google 登入…';
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, googleProvider);
    } else if (err?.code !== 'auth/popup-closed-by-user') {
      el.authStatus.textContent = `登入失敗：${err?.code || err?.message}`;
    } else {
      el.authStatus.textContent = '已取消登入';
    }
  }
}

el.googleLoginBtn.addEventListener('click', handleGoogleLogin);
el.welcomeGoogleBtn.addEventListener('click', handleGoogleLogin);

el.welcomeDemoBtn.addEventListener('click', () => {
  sessionStorage.setItem('mino-demo-active', '1');
  store.connectDemo();
  showWorkspaceUI({ isDemo: true, displayName: '' });
});

el.demoExitBtn.addEventListener('click', () => {
  sessionStorage.removeItem('mino-demo-active');
  store.disconnect();
  showWelcomeUI('已結束本地試用模式');
});

el.signOutBtn.addEventListener('click', async () => {
  await signOut(auth);
});

// ===================== GOOGLE CALENDAR SYNC =====================
let gcalState = { connected: false, calendars: [], excludedCalendarNames: ['學校行程'] };
let gcalBusy = false;
let stopGcalListener = null;

function gcalTimestampToDate(ts) {
  if (!ts) return null;
  if (typeof ts.toDate === 'function') return ts.toDate();
  if (typeof ts.seconds === 'number') return new Date(ts.seconds * 1000);
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? null : d;
}

function renderGcalUi() {
  const isFirebase = appData.mode === 'firebase' && Boolean(appData.uid);
  if (!el.calGcalSyncBtn) return;
  el.calGcalSyncBtn.hidden = !isFirebase;
  if (!isFirebase) {
    if (el.calGcalSettingsBtn) el.calGcalSettingsBtn.hidden = true;
    return;
  }

  const connected = Boolean(gcalState?.connected);
  el.calGcalSyncBtn.disabled = gcalBusy;
  if (connected) {
    el.calGcalSyncBtn.textContent = gcalBusy ? '同步中…' : '⟳ 同步日曆';
    el.calGcalSyncBtn.classList.add('is-accent');
    if (el.calGcalSettingsBtn) el.calGcalSettingsBtn.hidden = false;
  } else {
    el.calGcalSyncBtn.textContent = gcalBusy ? '跳轉授權中…' : '連結 Google 日曆';
    el.calGcalSyncBtn.classList.remove('is-accent');
    if (el.calGcalSettingsBtn) el.calGcalSettingsBtn.hidden = true;
  }

  if (el.gcalStatusText) {
    const dt = gcalTimestampToDate(gcalState?.lastSyncAt);
    const timeStr = dt
      ? new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', dateStyle: 'short', timeStyle: 'short' }).format(dt)
      : '尚未同步';
    el.gcalStatusText.textContent = connected
      ? `已連結（每 15 分鐘自動雙向同步）。上次同步：${timeStr}`
      : '尚未連結 Google Calendar。';
  }

  if (el.gcalCalendarList) {
    el.gcalCalendarList.replaceChildren();
    const cals = Array.isArray(gcalState?.calendars) ? gcalState.calendars : [];
    if (!cals.length) {
      const p = document.createElement('p');
      p.className = 'mino-empty-hint';
      p.textContent = '尚無子日曆資料。';
      el.gcalCalendarList.append(p);
    } else {
      cals.forEach((cal) => {
        const label = document.createElement('label');
        label.className = 'mino-gcal-item';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = !cal.excluded;
        cb.dataset.calName = cal.summary;
        const span = document.createElement('span');
        span.textContent = cal.primary ? `${cal.summary}（主日曆）` : cal.summary;
        label.append(cb, span);
        el.gcalCalendarList.append(label);
      });
    }
  }
}

function startGcalListener(uid) {
  stopGcalListener?.();
  stopGcalListener = onSnapshot(
    userDoc(uid, 'integrations', 'googleCalendar'),
    (snap) => {
      gcalState = snap.exists()
        ? snap.data()
        : { connected: false, calendars: [], excludedCalendarNames: ['學校行程'] };
      renderGcalUi();
    },
    (err) => {
      console.warn('無法讀取 Google 日曆同步狀態：', err.code || err.message);
    },
  );
}

function stopGcalSyncListener() {
  stopGcalListener?.();
  stopGcalListener = null;
  gcalState = { connected: false, calendars: [], excludedCalendarNames: ['學校行程'] };
  renderGcalUi();
}

async function triggerGcalSync(payload = {}) {
  if (appData.mode !== 'firebase' || !appData.uid || gcalBusy) return;
  gcalBusy = true;
  renderGcalUi();
  if (el.gcalFeedback) el.gcalFeedback.textContent = '同步中…';
  try {
    const fn = httpsCallable(functionsClient, 'googleCalendarSync');
    const res = await fn(payload);
    const data = res?.data || {};
    if (data.disconnected) {
      if (el.gcalFeedback) el.gcalFeedback.textContent = '已中斷連結。';
      el.gcalModal?.close();
    } else {
      const s = data.summary || {};
      const msg = `同步完成：+${s.pulledCreated || 0} / 更新 ${s.pulledUpdated || 0} / 推送 +${s.pushedCreated || 0}`;
      if (el.gcalFeedback) el.gcalFeedback.textContent = msg;
      el.authStatus.textContent = msg;
    }
  } catch (err) {
    const msg = err?.message || '同步失敗，請稍後再試。';
    if (el.gcalFeedback) el.gcalFeedback.textContent = msg;
    el.authStatus.textContent = msg;
  } finally {
    gcalBusy = false;
    renderGcalUi();
  }
}

el.calGcalSyncBtn?.addEventListener('click', async () => {
  if (appData.mode !== 'firebase' || !appData.uid || gcalBusy) return;
  if (gcalState?.connected) {
    await triggerGcalSync();
    return;
  }
  gcalBusy = true;
  renderGcalUi();
  try {
    const fn = httpsCallable(functionsClient, 'googleCalendarAuthUrl');
    const res = await fn({ returnUrl: `${window.location.origin}${window.location.pathname}` });
    const url = res?.data?.url;
    if (url) window.location.assign(url);
  } catch (err) {
    el.authStatus.textContent = err?.message || '無法取得 Google 日曆授權連結。';
    gcalBusy = false;
    renderGcalUi();
  }
});

el.calGcalSettingsBtn?.addEventListener('click', () => {
  if (el.gcalFeedback) el.gcalFeedback.textContent = '';
  renderGcalUi();
  el.gcalModal?.showModal();
});

el.gcalSaveAndSyncBtn?.addEventListener('click', async () => {
  const excludedCalendarNames = [];
  el.gcalCalendarList?.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
    if (!cb.checked && cb.dataset.calName) excludedCalendarNames.push(cb.dataset.calName);
  });
  await triggerGcalSync({ excludedCalendarNames });
});

el.gcalDisconnectBtn?.addEventListener('click', async () => {
  if (!window.confirm('確定要中斷 Google Calendar 同步嗎？既有行程仍會保留。')) return;
  await triggerGcalSync({ disconnect: true });
});

// Handle OAuth callback query status (?gcal=connected / ?gcal=error)
(() => {
  const params = new URLSearchParams(window.location.search);
  const gcalStatus = params.get('gcal');
  if (!gcalStatus) return;
  if (gcalStatus === 'connected') {
    el.authStatus.textContent = 'Google 日曆已連結並完成同步';
  } else if (gcalStatus === 'error' || gcalStatus === 'no_refresh_token') {
    el.authStatus.textContent = 'Google 日曆授權未完成，請重試';
  }
  params.delete('gcal');
  const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`;
  window.history.replaceState({}, '', nextUrl);
})();

// Check redirect result silently
getRedirectResult(auth).catch(() => {});

onAuthStateChanged(auth, (user) => {
  if (user) {
    sessionStorage.removeItem('mino-demo-active');
    store.connectFirebase(user.uid);
    startGcalListener(user.uid);
    showWorkspaceUI({ isDemo: false, displayName: user.displayName || user.email || '使用者' });
    renderGcalUi();
  } else if (sessionStorage.getItem('mino-demo-active') === '1') {
    stopGcalSyncListener();
    store.connectDemo();
    showWorkspaceUI({ isDemo: true, displayName: '' });
    renderGcalUi();
  } else {
    stopGcalSyncListener();
    store.disconnect();
    showWelcomeUI('尚未登入');
  }
});
