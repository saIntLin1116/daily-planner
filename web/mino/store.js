import {
  addDoc,
  deleteDoc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  userCollection,
  userDoc,
  writeBatch,
  db,
} from '../shared/firebase.js';
import { addDaysToDateKey, taipeiDateKey } from '../shared/dates.js';

const DEMO_STORAGE_KEY = 'mino-planner-demo-state-v2';

export const DEFAULT_EXAM_CATEGORY_ID = 'cat-exams';
export const DEFAULT_EVENT_CATEGORIES = ['課業', '工作', '生活', '社交', '其他'];
export const DEFAULT_EVENT_CATEGORY_COLORS = {
  課業: '#3b82f6',
  工作: '#c04868',
  生活: '#a78bfa',
  社交: '#14b8a6',
  其他: '#85858b',
  行程: '#78a0e5',
};
export const EVENT_CATEGORY_PALETTE = ['#3b82f6', '#c04868', '#a78bfa', '#14b8a6', '#f59e0b', '#85858b'];

function createId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildInitialDemoData() {
  const today = taipeiDateKey();
  const d1 = addDaysToDateKey(today, 1);
  const d2 = addDaysToDateKey(today, 2);
  const d3 = addDaysToDateKey(today, 3);
  const d5 = addDaysToDateKey(today, 5);
  const d7 = addDaysToDateKey(today, 7);

  return {
    categories: [
      {
        id: DEFAULT_EXAM_CATEGORY_ID,
        name: '考試',
        type: 'structured',
        color: '#a78bfa',
        order: 0,
        isSystem: true,
      },
      {
        id: 'cat-homework',
        name: '作業報告',
        type: 'simple',
        color: '#76bcb5',
        order: 1,
        isSystem: false,
      },
    ],
    exams: [
      {
        id: 'exam-heat',
        categoryId: DEFAULT_EXAM_CATEGORY_ID,
        title: '熱傳',
        rangeLabel: 'Ch1~3',
        examDate: d5,
        color: '#a78bfa',
        status: 'active',
        order: 0,
      },
      {
        id: 'exam-dynamics',
        categoryId: DEFAULT_EXAM_CATEGORY_ID,
        title: '動力',
        rangeLabel: 'Ch4~6',
        examDate: d7,
        color: '#60a5fa',
        status: 'active',
        order: 1,
      },
    ],
    tasks: [
      {
        id: 'task-heat-1',
        name: 'Ch1 熱傳導基礎',
        status: 'done',
        plannedDate: today,
        timeBucket: 'morning',
        timelineAfterEventId: 'evt-morning-1',
        timelineOrder: 0,
        estimatedMinutes: 45,
        examId: 'exam-heat',
        categoryId: DEFAULT_EXAM_CATEGORY_ID,
        isChapter: true,
        minoBucket: 'category',
        order: 0,
        note: '重點例題 1-1 ~ 1-8',
      },
      {
        id: 'task-heat-2',
        name: 'Ch2 一維穩態熱傳',
        status: 'pending',
        plannedDate: today,
        timeBucket: 'afternoon',
        timelineAfterEventId: '',
        timelineOrder: 0,
        estimatedMinutes: 90,
        examId: 'exam-heat',
        categoryId: DEFAULT_EXAM_CATEGORY_ID,
        isChapter: true,
        minoBucket: 'category',
        order: 1,
        note: '',
      },
      {
        id: 'task-heat-3',
        name: 'Ch3 二維與瞬態',
        status: 'pending',
        plannedDate: d2,
        timeBucket: 'morning',
        timelineAfterEventId: '',
        timelineOrder: 0,
        estimatedMinutes: 60,
        examId: 'exam-heat',
        categoryId: DEFAULT_EXAM_CATEGORY_ID,
        isChapter: true,
        minoBucket: 'category',
        order: 2,
        note: '',
      },
      {
        id: 'task-heat-4',
        name: '考古',
        status: 'pending',
        plannedDate: d3,
        timeBucket: 'evening',
        timelineAfterEventId: '',
        timelineOrder: 0,
        estimatedMinutes: 90,
        examId: 'exam-heat',
        categoryId: DEFAULT_EXAM_CATEGORY_ID,
        isChapter: true,
        minoBucket: 'category',
        order: 3,
        note: '近三年期中考題',
      },
      {
        id: 'task-heat-5',
        name: '公式',
        status: 'pending',
        plannedDate: '',
        timeBucket: 'unassigned',
        timelineAfterEventId: '',
        timelineOrder: 0,
        estimatedMinutes: 30,
        examId: 'exam-heat',
        categoryId: DEFAULT_EXAM_CATEGORY_ID,
        isChapter: true,
        minoBucket: 'category',
        order: 4,
        note: '整理一張速記卡',
      },
      {
        id: 'task-dyn-1',
        name: 'Ch4 質點運動學',
        status: 'pending',
        plannedDate: today,
        timeBucket: 'morning',
        timelineAfterEventId: 'evt-morning-1',
        timelineOrder: 1,
        estimatedMinutes: 35,
        examId: 'exam-dynamics',
        categoryId: DEFAULT_EXAM_CATEGORY_ID,
        isChapter: true,
        minoBucket: 'category',
        order: 0,
        note: '',
      },
      {
        id: 'task-dyn-2',
        name: 'Ch5 功與能（上）',
        status: 'pending',
        plannedDate: d1,
        timeBucket: 'afternoon',
        timelineAfterEventId: '',
        timelineOrder: 0,
        estimatedMinutes: 60,
        examId: 'exam-dynamics',
        categoryId: DEFAULT_EXAM_CATEGORY_ID,
        isChapter: true,
        minoBucket: 'category',
        order: 1,
        note: '',
      },
      {
        id: 'task-hw-1',
        name: '流力實驗預報',
        status: 'pending',
        plannedDate: d1,
        timeBucket: 'evening',
        timelineAfterEventId: '',
        timelineOrder: 0,
        estimatedMinutes: 45,
        examId: '',
        categoryId: 'cat-homework',
        isChapter: false,
        minoBucket: 'category',
        order: 0,
        note: '',
      },
      {
        id: 'task-misc-1',
        name: '領圖書館預約書',
        status: 'pending',
        plannedDate: today,
        timeBucket: 'evening',
        timelineAfterEventId: '',
        timelineOrder: 0,
        estimatedMinutes: 20,
        examId: '',
        categoryId: '',
        isChapter: false,
        minoBucket: 'misc',
        order: 0,
        note: '',
      },
      {
        id: 'task-misc-2',
        name: '買自動鉛筆筆芯',
        status: 'pending',
        plannedDate: '',
        timeBucket: 'unassigned',
        timelineAfterEventId: '',
        timelineOrder: 0,
        estimatedMinutes: 15,
        examId: '',
        categoryId: '',
        isChapter: false,
        minoBucket: 'misc',
        order: 1,
        note: '',
      },
    ],
    events: [
      {
        id: 'evt-morning-1',
        name: '工程數學演習課',
        date: today,
        startTime: '08:30',
        endTime: '09:30',
        allDay: false,
        category: '課業',
        categoryColor: '#3b82f6',
        note: '綜合館 102',
      },
      {
        id: 'evt-1',
        name: '熱傳導正課',
        date: today,
        startTime: '10:30',
        endTime: '12:00',
        allDay: false,
        category: '課業',
        categoryColor: '#3b82f6',
        note: '工綜 203',
      },
      {
        id: 'evt-2',
        name: '實驗室討論',
        date: d2,
        startTime: '14:00',
        endTime: '15:30',
        allDay: false,
        category: '工作',
        categoryColor: '#c04868',
        note: '',
      },
    ],
    eventCategories: [
      { id: encodeURIComponent('課業'), name: '課業', color: '#3b82f6' },
      { id: encodeURIComponent('工作'), name: '工作', color: '#c04868' },
      { id: encodeURIComponent('生活'), name: '生活', color: '#a78bfa' },
      { id: encodeURIComponent('社交'), name: '社交', color: '#14b8a6' },
      { id: encodeURIComponent('其他'), name: '其他', color: '#85858b' },
    ],
    whiteboard: {
      mode: 'text',
      text: '• 記得印熱傳考古題\n• Ch2 邊界條件整理\n• 星期五前繳實驗預報',
      strokes: [],
    },
  };
}

export function createMinoStore(onChange) {
  let mode = 'idle'; // 'idle' | 'firebase' | 'demo'
  let uid = null;
  let unsubs = [];

  const state = {
    categories: [],
    exams: [],
    tasks: [],
    events: [],
    eventCategories: [],
    whiteboard: { mode: 'text', text: '', strokes: [] },
  };

  let minoTasksCache = [];
  let standardScheduledTasksCache = [];

  function rebuildMergedTasks() {
    const merged = [...minoTasksCache, ...standardScheduledTasksCache];
    merged.sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999));
    state.tasks = merged;
  }

  function taskCollectionForId(taskId) {
    const found = state.tasks.find((t) => t.id === taskId);
    return found?._collection === 'tasks' ? 'tasks' : 'minoTasks';
  }

  function emit() {
    onChange({
      mode,
      uid,
      categories: state.categories,
      exams: state.exams,
      tasks: state.tasks,
      events: state.events,
      eventCategories: state.eventCategories,
      whiteboard: state.whiteboard,
    });
  }

  function persistDemo() {
    if (mode !== 'demo') return;
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Demo localStorage save failed:', e);
    }
  }

  function stopListeners() {
    unsubs.forEach((fn) => {
      try { fn(); } catch {}
    });
    unsubs = [];
  }

  function ensureDefaultExamCategoryInMemory(cats) {
    const sorted = [...cats].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    if (!sorted.some((c) => c.id === DEFAULT_EXAM_CATEGORY_ID || c.name === '考試')) {
      sorted.unshift({
        id: DEFAULT_EXAM_CATEGORY_ID,
        name: '考試',
        type: 'structured',
        color: '#a78bfa',
        order: 0,
        isSystem: true,
      });
    }
    return sorted;
  }

  function connectDemo() {
    stopListeners();
    mode = 'demo';
    uid = null;
    let saved = null;
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch {}
    const init = saved && Array.isArray(saved.categories) ? saved : buildInitialDemoData();
    state.categories = ensureDefaultExamCategoryInMemory(init.categories || []);
    state.exams = Array.isArray(init.exams) ? init.exams : [];
    minoTasksCache = (Array.isArray(init.tasks) ? init.tasks : []).map((t) => ({ ...t, _collection: 'minoTasks' }));
    standardScheduledTasksCache = [];
    rebuildMergedTasks();
    state.events = Array.isArray(init.events) ? init.events : [];
    state.eventCategories = Array.isArray(init.eventCategories)
      ? init.eventCategories
      : buildInitialDemoData().eventCategories;
    state.whiteboard = init.whiteboard || { mode: 'text', text: '', strokes: [] };
    persistDemo();
    emit();
  }

  function connectFirebase(userId) {
    stopListeners();
    mode = 'firebase';
    uid = userId;
    minoTasksCache = [];
    standardScheduledTasksCache = [];

    // Ensure default "考試" category exists once
    let ensuredDefaultCat = false;

    unsubs.push(
      onSnapshot(userCollection(uid, 'minoCategories'), async (snap) => {
        const list = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
        if (list.length === 0 && !ensuredDefaultCat) {
          ensuredDefaultCat = true;
          try {
            await setDoc(userDoc(uid, 'minoCategories', DEFAULT_EXAM_CATEGORY_ID), {
              name: '考試',
              type: 'structured',
              color: '#a78bfa',
              order: 0,
              isSystem: true,
              createdAt: serverTimestamp(),
            });
          } catch (err) {
            console.error('Create default exam category failed:', err);
          }
        }
        state.categories = ensureDefaultExamCategoryInMemory(list);
        emit();
      }),
    );

    unsubs.push(
      onSnapshot(userCollection(uid, 'minoExams'), (snap) => {
        state.exams = snap.docs
          .map((d) => ({ ...d.data(), id: d.id }))
          .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
        emit();
      }),
    );

    // Mino's own isolated tasks collection (exam chapters, left categories, Mino misc)
    // -> Never leaks into standard Daily Planner's Inbox!
    unsubs.push(
      onSnapshot(userCollection(uid, 'minoTasks'), (snap) => {
        minoTasksCache = snap.docs.map((d) => ({
          ...d.data({ serverTimestamps: 'estimate' }),
          id: d.id,
          _collection: 'minoTasks',
          _fromStandard: false,
        }));
        rebuildMergedTasks();
        emit();
      }),
    );

    // Read ALL standard Daily Planner `tasks` (including any legacy exam chapters saved before minoTasks split)
    unsubs.push(
      onSnapshot(userCollection(uid, 'tasks'), (snap) => {
        standardScheduledTasksCache = snap.docs
          .map((d) => ({
            ...d.data({ serverTimestamps: 'estimate' }),
            id: d.id,
            _collection: 'tasks',
            _fromStandard: true,
          }))
          .filter((t) => !t.deletedAt);
        rebuildMergedTasks();
        emit();
      }),
    );

    // Shared `events` collection with standard Daily Planner & Google Calendar sync!
    unsubs.push(
      onSnapshot(userCollection(uid, 'events'), (snap) => {
        state.events = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
        emit();
      }),
    );

    // Shared `categories` (event categories & colors) with standard Daily Planner!
    unsubs.push(
      onSnapshot(userCollection(uid, 'categories'), (snap) => {
        state.eventCategories = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
        emit();
      }),
    );

    unsubs.push(
      onSnapshot(userDoc(uid, 'notes', 'minoWhiteboard'), (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const decodedStrokes = Array.isArray(data.strokes)
            ? data.strokes.map((s) => ({
              ...s,
              points: Array.isArray(s?.points)
                ? s.points.map((p) => (Array.isArray(p) ? p : [Number(p?.x) || 0, Number(p?.y) || 0]))
                : [],
            }))
            : [];
          state.whiteboard = {
            mode: data.mode === 'draw' ? 'draw' : 'text',
            text: typeof data.text === 'string' ? data.text : '',
            strokes: decodedStrokes,
          };
        } else {
          state.whiteboard = { mode: 'text', text: '', strokes: [] };
        }
        emit();
      }),
    );
  }

  function disconnect() {
    stopListeners();
    mode = 'idle';
    uid = null;
    minoTasksCache = [];
    standardScheduledTasksCache = [];
    state.categories = [];
    state.exams = [];
    state.tasks = [];
    state.events = [];
    state.eventCategories = [];
    state.whiteboard = { mode: 'text', text: '', strokes: [] };
    emit();
  }

  // ---- CRUD: Categories ----
  async function addCategory({ name, type = 'simple', color = '#76bcb5' }) {
    const cleanName = String(name || '').trim();
    if (!cleanName) return null;
    const order = state.categories.length;
    if (mode === 'demo') {
      const cat = { id: createId('cat'), name: cleanName, type, color, order, isSystem: false };
      state.categories = [...state.categories, cat];
      persistDemo();
      emit();
      return cat.id;
    }
    if (mode === 'firebase' && uid) {
      const ref = await addDoc(userCollection(uid, 'minoCategories'), {
        name: cleanName,
        type,
        color,
        order,
        isSystem: false,
        createdAt: serverTimestamp(),
      });
      return ref.id;
    }
    return null;
  }

  async function deleteCategory(categoryId) {
    if (categoryId === DEFAULT_EXAM_CATEGORY_ID) return;
    if (mode === 'demo') {
      const examIds = new Set(state.exams.filter((e) => e.categoryId === categoryId).map((e) => e.id));
      state.categories = state.categories.filter((c) => c.id !== categoryId);
      state.exams = state.exams.filter((e) => e.categoryId !== categoryId);
      minoTasksCache = minoTasksCache.filter((t) => t.categoryId !== categoryId && !examIds.has(t.examId));
      rebuildMergedTasks();
      persistDemo();
      emit();
      return;
    }
    if (mode === 'firebase' && uid) {
      const batch = writeBatch(db);
      batch.delete(userDoc(uid, 'minoCategories', categoryId));
      const examIds = new Set();
      state.exams.forEach((e) => {
        if (e.categoryId === categoryId) {
          examIds.add(e.id);
          batch.delete(userDoc(uid, 'minoExams', e.id));
        }
      });
      state.tasks.forEach((t) => {
        if (t._collection === 'minoTasks' && (t.categoryId === categoryId || (t.examId && examIds.has(t.examId)))) {
          batch.delete(userDoc(uid, 'minoTasks', t.id));
        }
      });
      await batch.commit();
    }
  }

  // ---- CRUD: Exams / Structured Milestones ----
  async function addExam({ categoryId, title, rangeLabel = '', examDate = '', color = '#a78bfa', initialChapters = [] }) {
    const cleanTitle = String(title || '').trim();
    if (!cleanTitle) return null;
    const order = state.exams.filter((e) => e.categoryId === categoryId).length;
    const chapters = initialChapters
      .map((s) => String(s || '').trim())
      .filter(Boolean);

    if (mode === 'demo') {
      const examId = createId('exam');
      const exam = {
        id: examId,
        categoryId,
        title: cleanTitle,
        rangeLabel: String(rangeLabel || '').trim(),
        examDate: examDate || '',
        color,
        status: 'active',
        order,
      };
      state.exams = [...state.exams, exam];
      const newTasks = chapters.map((ch, idx) => ({
        id: createId('task'),
        name: ch,
        status: 'pending',
        plannedDate: '',
        timeBucket: 'unassigned',
        examId,
        categoryId,
        isChapter: true,
        minoBucket: 'category',
        order: idx,
        note: '',
      }));
      if (newTasks.length) {
        minoTasksCache = [...minoTasksCache, ...newTasks.map((t) => ({ ...t, _collection: 'minoTasks', _fromStandard: false }))];
        rebuildMergedTasks();
      }
      persistDemo();
      emit();
      return examId;
    }

    if (mode === 'firebase' && uid) {
      const ref = await addDoc(userCollection(uid, 'minoExams'), {
        categoryId,
        title: cleanTitle,
        rangeLabel: String(rangeLabel || '').trim(),
        examDate: examDate || '',
        color,
        status: 'active',
        order,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (chapters.length) {
        const batch = writeBatch(db);
        chapters.forEach((ch, idx) => {
          const tRef = userDoc(uid, 'minoTasks', createId('ch'));
          batch.set(tRef, {
            name: ch,
            status: 'pending',
            plannedDate: '',
            dueDate: examDate || '',
            timeBucket: 'unassigned',
            timeBucketLockedByWeb: false,
            examId: ref.id,
            categoryId,
            isChapter: true,
            minoBucket: 'category',
            order: idx,
            note: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
      return ref.id;
    }
    return null;
  }

  async function updateExam(examId, patch) {
    if (mode === 'demo') {
      state.exams = state.exams.map((e) => (e.id === examId ? { ...e, ...patch } : e));
      // Sync title / examDate to linked parent-schedule task if present
      if (Object.hasOwn(patch, 'title') || Object.hasOwn(patch, 'examDate')) {
        minoTasksCache = minoTasksCache.map((t) => {
          if (t.examId === examId && t.isParentSchedule) {
            return {
              ...t,
              ...(Object.hasOwn(patch, 'title') ? { name: patch.title } : {}),
              ...(Object.hasOwn(patch, 'examDate') ? { dueDate: patch.examDate || '' } : {}),
            };
          }
          return t;
        });
        rebuildMergedTasks();
      }
      persistDemo();
      emit();
      return;
    }
    if (mode === 'firebase' && uid) {
      await updateDoc(userDoc(uid, 'minoExams', examId), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      const parentTask = state.tasks.find((t) => t.examId === examId && t.isParentSchedule);
      if (parentTask && (Object.hasOwn(patch, 'title') || Object.hasOwn(patch, 'examDate'))) {
        await updateDoc(userDoc(uid, taskCollectionForId(parentTask.id), parentTask.id), {
          ...(Object.hasOwn(patch, 'title') ? { name: patch.title } : {}),
          ...(Object.hasOwn(patch, 'examDate') ? { dueDate: patch.examDate || '' } : {}),
          updatedAt: serverTimestamp(),
        });
      }
    }
  }

  async function toggleExamComplete(exam) {
    const nextStatus = exam.status === 'archived' ? 'active' : 'archived';
    await updateExam(exam.id, {
      status: nextStatus,
      completedAt: nextStatus === 'archived' ? new Date().toISOString() : null,
    });
  }

  async function deleteExam(examId) {
    if (mode === 'demo') {
      state.exams = state.exams.filter((e) => e.id !== examId);
      minoTasksCache = minoTasksCache.filter((t) => t.examId !== examId);
      rebuildMergedTasks();
      persistDemo();
      emit();
      return;
    }
    if (mode === 'firebase' && uid) {
      const batch = writeBatch(db);
      batch.delete(userDoc(uid, 'minoExams', examId));
      state.tasks.forEach((t) => {
        if (t.examId === examId && t._collection === 'minoTasks') {
          batch.delete(userDoc(uid, 'minoTasks', t.id));
        }
      });
      await batch.commit();
    }
  }

  // ---- CRUD: Tasks & Chapters ----
  function normalizeEstimatedMinutes(value) {
    if (value === '' || value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? Math.min(1440, Math.round(n)) : null;
  }

  async function addTask({
    name,
    plannedDate = '',
    dueDate = '',
    timeBucket = 'unassigned',
    timelineAfterEventId = null,
    estimatedMinutes = null,
    examId = '',
    categoryId = '',
    isChapter = false,
    isParentSchedule = false,
    minoBucket = 'misc',
    note = '',
  }) {
    const cleanName = String(name || '').trim();
    if (!cleanName) return null;
    const siblingCount = isChapter && examId
      ? state.tasks.filter((t) => t.examId === examId && !t.isParentSchedule).length
      : state.tasks.length;
    const exam = examId ? state.exams.find((e) => e.id === examId) : null;
    const sameBucketTasks = plannedDate
      ? state.tasks.filter((t) => t.plannedDate === plannedDate && (t.timeBucket || 'unassigned') === timeBucket)
      : [];
    const maxTimelineOrder = sameBucketTasks.reduce(
      (max, t) => Math.max(max, Number.isFinite(t.timelineOrder) ? t.timelineOrder : -1),
      -1,
    );

    const payload = {
      name: cleanName,
      status: 'pending',
      plannedDate: plannedDate || '',
      dueDate: dueDate || exam?.examDate || '',
      timeBucket: plannedDate ? timeBucket : 'unassigned',
      timeBucketLockedByWeb: Boolean(plannedDate && timeBucket !== 'unassigned'),
      timelineAfterEventId: plannedDate ? (timelineAfterEventId ?? null) : null,
      timelineOrder: plannedDate ? maxTimelineOrder + 1 : null,
      estimatedMinutes: normalizeEstimatedMinutes(estimatedMinutes),
      examId: examId || '',
      categoryId: categoryId || '',
      isChapter: Boolean(isChapter),
      isParentSchedule: Boolean(isParentSchedule),
      minoBucket,
      order: siblingCount,
      note: String(note || '').trim(),
    };

    if (mode === 'demo') {
      const item = { id: createId('task'), ...payload, _collection: 'minoTasks', _fromStandard: false };
      minoTasksCache = [...minoTasksCache, item];
      rebuildMergedTasks();
      persistDemo();
      emit();
      return item.id;
    }
    if (mode === 'firebase' && uid) {
      const ref = await addDoc(userCollection(uid, 'minoTasks'), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return ref.id;
    }
    return null;
  }

  async function updateTask(taskId, patch) {
    const cleanPatch = { ...patch };
    if (Object.hasOwn(cleanPatch, 'estimatedMinutes')) {
      cleanPatch.estimatedMinutes = normalizeEstimatedMinutes(cleanPatch.estimatedMinutes);
    }
    if (mode === 'demo') {
      minoTasksCache = minoTasksCache.map((t) => (t.id === taskId ? { ...t, ...cleanPatch } : t));
      rebuildMergedTasks();
      persistDemo();
      emit();
      return;
    }
    if (mode === 'firebase' && uid) {
      await updateDoc(userDoc(uid, taskCollectionForId(taskId), taskId), {
        ...cleanPatch,
        updatedAt: serverTimestamp(),
      });
    }
  }

  async function toggleTaskDone(task) {
    const nextStatus = task.status === 'done' ? 'pending' : 'done';
    await updateTask(task.id, {
      status: nextStatus,
      completedAt: nextStatus === 'done' ? new Date().toISOString() : null,
    });
  }

  async function scheduleTask(taskId, plannedDate, timeBucket = 'unassigned', afterEventId = null) {
    const validBucket = ['unassigned', 'morning', 'afternoon', 'evening'].includes(timeBucket)
      ? timeBucket
      : 'unassigned';
    // Reset timelineOrder when moving to a new date/bucket so stale order from another day never sticks
    const sameBucketTasks = plannedDate
      ? state.tasks.filter((t) => t.id !== taskId && t.plannedDate === plannedDate && (t.timeBucket || 'unassigned') === validBucket)
      : [];
    const nextOrder = plannedDate
      ? sameBucketTasks.reduce((max, t) => Math.max(max, Number.isFinite(t.timelineOrder) ? t.timelineOrder : -1), -1) + 1
      : null;

    await updateTask(taskId, {
      plannedDate: plannedDate || '',
      timeBucket: plannedDate ? validBucket : 'unassigned',
      timeBucketLockedByWeb: Boolean(plannedDate && validBucket !== 'unassigned'),
      timelineAfterEventId: plannedDate ? (afterEventId ?? null) : null,
      timelineOrder: nextOrder,
    });
  }

  /**
   * Places a task into a specific (plannedDate, timeBucket, afterEventId) slot
   * and re-indexes timelineOrder across all tasks in that slot so users can freely
   * sort cards before, between, or after multiple events in the same time bucket.
   */
  async function placeTaskInSlot({
    taskId,
    plannedDate,
    timeBucket = 'unassigned',
    afterEventId = '',
    orderedSiblingIds = [],
  }) {
    const validBucket = ['unassigned', 'morning', 'afternoon', 'evening'].includes(timeBucket)
      ? timeBucket
      : 'unassigned';
    // Keep '' explicitly to mean "before the first event in this bucket" (null means unspecified)
    const normalizedAfter = typeof afterEventId === 'string' ? afterEventId : null;

    // Build final ordered list of IDs in this target slot
    const finalOrderIds = orderedSiblingIds.includes(taskId)
      ? orderedSiblingIds
      : [...orderedSiblingIds, taskId];

    if (mode === 'demo') {
      const orderMap = new Map(finalOrderIds.map((id, idx) => [id, idx]));
      minoTasksCache = minoTasksCache.map((t) => {
        if (t.id === taskId) {
          return {
            ...t,
            plannedDate,
            timeBucket: validBucket,
            timeBucketLockedByWeb: validBucket !== 'unassigned',
            timelineAfterEventId: normalizedAfter,
            timelineOrder: orderMap.get(t.id) ?? 0,
          };
        }
        if (orderMap.has(t.id)) {
          return {
            ...t,
            timelineAfterEventId: normalizedAfter,
            timelineOrder: orderMap.get(t.id),
          };
        }
        return t;
      });
      rebuildMergedTasks();
      persistDemo();
      emit();
      return;
    }

    if (mode === 'firebase' && uid) {
      const batch = writeBatch(db);
      finalOrderIds.forEach((id, idx) => {
        const ref = userDoc(uid, taskCollectionForId(id), id);
        if (id === taskId) {
          batch.update(ref, {
            plannedDate,
            timeBucket: validBucket,
            timeBucketLockedByWeb: validBucket !== 'unassigned',
            timelineAfterEventId: normalizedAfter,
            timelineOrder: idx,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(ref, {
            timelineAfterEventId: normalizedAfter,
            timelineOrder: idx,
            updatedAt: serverTimestamp(),
          });
        }
      });
      await batch.commit();
    }
  }

  async function ensureParentScheduleTask(examId) {
    const existing = state.tasks.find((t) => t.examId === examId && t.isParentSchedule);
    if (existing) return existing.id;
    const exam = state.exams.find((e) => e.id === examId);
    if (!exam) return null;
    return addTask({
      name: exam.title,
      dueDate: exam.examDate || '',
      examId: exam.id,
      categoryId: exam.categoryId,
      isChapter: false,
      isParentSchedule: true,
      minoBucket: 'category',
      note: exam.rangeLabel || '',
    });
  }

  async function deleteTask(taskId) {
    if (mode === 'demo') {
      minoTasksCache = minoTasksCache.filter((t) => t.id !== taskId);
      rebuildMergedTasks();
      persistDemo();
      emit();
      return;
    }
    if (mode === 'firebase' && uid) {
      const col = taskCollectionForId(taskId);
      if (col === 'tasks') {
        await updateDoc(userDoc(uid, 'tasks', taskId), {
          deletedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(userDoc(uid, col, taskId));
      }
    }
  }

  // ---- CRUD: Shared Event Categories & Colors (`users/{uid}/categories`) ----
  function resolveEventCategoryColor(categoryName = '其他', fallbackEventColor = '') {
    const clean = String(categoryName || '其他').trim() || '其他';
    const saved = state.eventCategories.find((c) => c.name === clean && !c.deleted);
    if (saved && /^#[0-9a-f]{6}$/i.test(saved.color || '')) return saved.color;
    if (/^#[0-9a-f]{6}$/i.test(fallbackEventColor || '')) return fallbackEventColor;
    if (DEFAULT_EVENT_CATEGORY_COLORS[clean]) return DEFAULT_EVENT_CATEGORY_COLORS[clean];
    let hash = 0;
    for (const ch of clean) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
    return EVENT_CATEGORY_PALETTE[hash % EVENT_CATEGORY_PALETTE.length];
  }

  async function saveEventCategory(name, color) {
    const cleanName = String(name || '').trim();
    if (!cleanName) return null;
    const validColor = /^#[0-9a-f]{6}$/i.test(color || '')
      ? color
      : resolveEventCategoryColor(cleanName);
    const catId = encodeURIComponent(cleanName);

    if (mode === 'demo') {
      const existing = state.eventCategories.find((c) => c.name === cleanName && !c.deleted);
      if (existing) {
        state.eventCategories = state.eventCategories.map((c) => (
          c.name === cleanName ? { ...c, color: validColor, deleted: false } : c
        ));
      } else {
        state.eventCategories = [...state.eventCategories, { id: catId, name: cleanName, color: validColor }];
      }
      persistDemo();
      emit();
      return validColor;
    }

    if (mode === 'firebase' && uid) {
      const ref = userDoc(uid, 'categories', catId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          name: cleanName,
          color: validColor,
          deleted: false,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          name: cleanName,
          color: validColor,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return validColor;
    }
    return validColor;
  }

  // ---- CRUD: Fixed Events ----
  async function addEvent({
    name,
    date,
    startTime = '09:00',
    endTime = '10:00',
    allDay = false,
    category = '課業',
    categoryColor = '',
    note = '',
  }) {
    const cleanName = String(name || '').trim();
    if (!cleanName || !date) return null;
    const cleanCat = String(category || '其他').trim() || '其他';
    const resolvedColor = /^#[0-9a-f]{6}$/i.test(categoryColor || '')
      ? categoryColor
      : resolveEventCategoryColor(cleanCat);
    const payload = {
      name: cleanName,
      date,
      startTime: allDay ? '' : startTime,
      endTime: allDay ? '' : endTime,
      allDay: Boolean(allDay),
      category: cleanCat,
      categoryColor: resolvedColor,
      note: String(note || '').trim(),
    };
    if (mode === 'demo') {
      const item = { id: createId('evt'), ...payload };
      state.events = [...state.events, item];
      persistDemo();
      emit();
      return item.id;
    }
    if (mode === 'firebase' && uid) {
      const ref = await addDoc(userCollection(uid, 'events'), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return ref.id;
    }
    return null;
  }

  async function updateEvent(eventId, patch) {
    if (mode === 'demo') {
      state.events = state.events.map((e) => (e.id === eventId ? { ...e, ...patch } : e));
      persistDemo();
      emit();
      return;
    }
    if (mode === 'firebase' && uid) {
      await updateDoc(userDoc(uid, 'events', eventId), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    }
  }

  async function deleteEvent(eventId) {
    if (mode === 'demo') {
      state.events = state.events.filter((e) => e.id !== eventId);
      persistDemo();
      emit();
      return;
    }
    if (mode === 'firebase' && uid) {
      await deleteDoc(userDoc(uid, 'events', eventId));
    }
  }

  // ---- Whiteboard ----
  function clampStrokePoints(strokes) {
    if (!Array.isArray(strokes)) return [];
    return strokes.slice(-250).map((s) => {
      const pts = Array.isArray(s?.points) ? s.points : [];
      if (pts.length <= 300) return s;
      const step = (pts.length - 1) / 299;
      const sampled = [];
      for (let i = 0; i < 300; i += 1) sampled.push(pts[Math.round(i * step)]);
      return { ...s, points: sampled };
    });
  }

  async function saveWhiteboard(nextData) {
    const clean = {
      mode: nextData.mode === 'draw' ? 'draw' : 'text',
      text: typeof nextData.text === 'string' ? nextData.text : '',
      strokes: clampStrokePoints(nextData.strokes),
    };
    state.whiteboard = clean;
    if (mode === 'demo') {
      persistDemo();
      return;
    }
    if (mode === 'firebase' && uid) {
      // Firestore disallows nested arrays [[x,y]], so serialize points as [{x,y}]
      const firestoreStrokes = clean.strokes.map((s) => ({
        ...s,
        points: Array.isArray(s?.points)
          ? s.points.map((p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : { x: Number(p?.x) || 0, y: Number(p?.y) || 0 }))
          : [],
      }));
      await setDoc(userDoc(uid, 'notes', 'minoWhiteboard'), {
        mode: clean.mode,
        text: clean.text,
        strokes: firestoreStrokes,
        updatedAt: serverTimestamp(),
      }, { merge: true });
    }
  }

  return {
    getState: () => ({ mode, uid, ...state }),
    connectDemo,
    connectFirebase,
    disconnect,
    addCategory,
    deleteCategory,
    addExam,
    updateExam,
    toggleExamComplete,
    deleteExam,
    addTask,
    updateTask,
    toggleTaskDone,
    scheduleTask,
    placeTaskInSlot,
    ensureParentScheduleTask,
    deleteTask,
    addEvent,
    updateEvent,
    deleteEvent,
    saveEventCategory,
    resolveEventCategoryColor,
    saveWhiteboard,
  };
}
