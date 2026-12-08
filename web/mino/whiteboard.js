const COLORS = ['#f3eff0', '#a78bfa', '#76bcb5', '#fbbf24', '#fb7185'];
const WIDTHS = [2, 4, 8];
const MAX_UNDO = 100;
const CANVAS_BACKGROUND = '#282331';

function normalizeMode(mode) {
  return mode === 'draw' ? 'draw' : 'text';
}

function normalizeStrokes(value) {
  if (!Array.isArray(value)) return [];

  return value.map((stroke) => {
    if (!stroke || typeof stroke !== 'object') return null;
    const points = Array.isArray(stroke.points)
      ? stroke.points.map((point) => {
        if (!Array.isArray(point) || point.length < 2) return null;
        const x = Number(point[0]);
        const y = Number(point[1]);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
        return [Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y))];
      }).filter(Boolean)
      : [];
    if (points.length === 0) return null;

    const width = Number(stroke.width);
    return {
      color: typeof stroke.color === 'string' ? stroke.color : COLORS[1],
      width: Number.isFinite(width) && width > 0 ? width : WIDTHS[1],
      isEraser: Boolean(stroke.isEraser),
      points,
    };
  }).filter(Boolean);
}

function cloneStrokes(strokes) {
  return strokes.map((stroke) => ({
    color: stroke.color,
    width: stroke.width,
    isEraser: stroke.isEraser,
    points: stroke.points.map(([x, y]) => [x, y]),
  }));
}

export function createWhiteboardController(mountEl, { onSave, onStatusChange } = {}) {
  if (!mountEl || typeof mountEl.appendChild !== 'function') {
    throw new TypeError('createWhiteboardController requires a mount element.');
  }

  const saveCallback = typeof onSave === 'function' ? onSave : () => {};
  const statusCallback = typeof onStatusChange === 'function' ? onStatusChange : () => {};
  const root = document.createElement('section');
  root.className = 'mino-wbc';
  root.setAttribute('aria-label', '備忘錄與畫板');
  root.innerHTML = `
    <style>
      .mino-wbc{--wb-ink:#282331;--wb-muted:#827b8b;--wb-line:#e9e5ed;display:flex;flex-direction:column;gap:10px;width:100%;height:100%;min-height:300px;color:var(--wb-ink);font:500 14px/1.5 "Noto Sans TC",system-ui,sans-serif;}
      .mino-wbc *{box-sizing:border-box}
      .mino-wbc button,.mino-wbc textarea{font:inherit}
      .mino-wbc button{color:inherit}
      .mino-wbc button:focus-visible,.mino-wbc textarea:focus-visible{outline:3px solid #a78bfa;outline-offset:2px}
      .mino-wbc__modes{display:flex;align-self:flex-start;padding:3px;border:1px solid var(--wb-line);border-radius:11px;background:#f8f6fa;gap:3px}
      .mino-wbc__mode{min-height:34px;padding:5px 16px;border:0;border-radius:8px;background:transparent;color:var(--wb-muted);cursor:pointer}
      .mino-wbc__mode[aria-pressed="true"]{background:#fff;color:var(--wb-ink);box-shadow:0 1px 4px #2117351a}
      .mino-wbc__view{display:none;flex:1;min-height:0;flex-direction:column;gap:9px}
      .mino-wbc__view.is-active{display:flex}
      .mino-wbc__tools{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
      .mino-wbc__tools-colors,.mino-wbc__tools-widths{display:flex;gap:6px}
      .mino-wbc__tool{display:inline-flex;align-items:center;justify-content:center;min-width:34px;min-height:34px;padding:5px 9px;border:1px solid var(--wb-line);border-radius:9px;background:#fff;cursor:pointer;}
      .mino-wbc__tool:hover:not(:disabled){background:#f7f4fb;border-color:#d8cdeb}
      .mino-wbc__tool[aria-pressed="true"]{border-color:#8d71c5;background:#f4effb;box-shadow:inset 0 0 0 1px #8d71c5}
      .mino-wbc__tool:disabled{opacity:.42;cursor:default}
      .mino-wbc__divider{width:1px;height:22px;margin:0 2px;background:var(--wb-line)}
      .mino-wbc__swatch{width:18px;height:18px;border:1px solid #554a5c33;border-radius:50%;background:var(--swatch);}
      .mino-wbc__width-mark{display:block;width:20px;height:var(--mark-size);border-radius:99px;background:currentColor}
      .mino-wbc__textarea{flex:1;width:100%;min-height:210px;resize:vertical;padding:14px 15px;border:1px solid var(--wb-line);border-radius:12px;background:#fff;color:var(--wb-ink);line-height:1.8;}
      .mino-wbc__textarea::placeholder{color:#aaa3b0}
      .mino-wbc__canvas-wrap{position:relative;flex:1;min-height:220px;overflow:hidden;border:1px solid var(--wb-line);border-radius:12px;background:${CANVAS_BACKGROUND};}
      .mino-wbc__canvas{display:block;width:100%;height:100%;min-height:220px;touch-action:none;cursor:crosshair;}
      @media(max-width:480px){.mino-wbc{gap:8px}.mino-wbc__mode{padding-inline:12px}.mino-wbc__tool{min-height:36px}.mino-wbc__canvas-wrap,.mino-wbc__canvas{min-height:240px}}
    </style>
    <div class="mino-wbc__modes" role="group" aria-label="白板模式">
      <button class="mino-wbc__mode" type="button" data-mode="text" aria-pressed="true">文字</button>
      <button class="mino-wbc__mode" type="button" data-mode="draw" aria-pressed="false">畫板</button>
    </div>
    <section class="mino-wbc__view is-active" data-view="text" aria-label="文字備忘錄">
      <div class="mino-wbc__tools" aria-label="文字快速插入">
        <button class="mino-wbc__tool" type="button" data-insert="• " aria-label="插入項目符號">• 項目</button>
        <button class="mino-wbc__tool" type="button" data-insert="☐ " aria-label="插入待辦方框">☐ 待辦</button>
      </div>
      <textarea class="mino-wbc__textarea" aria-label="備忘錄內容" placeholder="備忘錄…"></textarea>
    </section>
    <section class="mino-wbc__view" data-view="draw" aria-label="繪圖畫板" aria-hidden="true">
      <div class="mino-wbc__tools" aria-label="畫筆工具">
        <div class="mino-wbc__tools-colors" role="group" aria-label="筆色"></div>
        <span class="mino-wbc__divider" aria-hidden="true"></span>
        <div class="mino-wbc__tools-widths" role="group" aria-label="筆觸粗細"></div>
        <span class="mino-wbc__divider" aria-hidden="true"></span>
        <button class="mino-wbc__tool" type="button" data-action="eraser" aria-pressed="false">橡皮擦</button>
        <button class="mino-wbc__tool" type="button" data-action="undo" disabled>復原</button>
        <button class="mino-wbc__tool" type="button" data-action="clear" disabled>全部清除</button>
      </div>
      <div class="mino-wbc__canvas-wrap"><canvas class="mino-wbc__canvas" aria-label="繪圖區，可使用滑鼠、觸控或 Apple Pencil"></canvas></div>
    </section>
  `;
  mountEl.appendChild(root);

  const textarea = root.querySelector('.mino-wbc__textarea');
  const canvas = root.querySelector('.mino-wbc__canvas');
  const canvasContext = canvas.getContext('2d');
  const colorTools = root.querySelector('.mino-wbc__tools-colors');
  const widthTools = root.querySelector('.mino-wbc__tools-widths');
  const undoButton = root.querySelector('[data-action="undo"]');
  const clearButton = root.querySelector('[data-action="clear"]');
  const eraserButton = root.querySelector('[data-action="eraser"]');
  const modeButtons = [...root.querySelectorAll('[data-mode]')];
  const views = [...root.querySelectorAll('[data-view]')];

  let mode = 'text';
  let text = '';
  let strokes = [];
  let selectedColor = COLORS[1];
  let selectedWidth = WIDTHS[1];
  let eraserMode = false;
  let activePointer = null;
  let activePointerId = null;
  let undoStack = [];
  let saveTimer = null;
  let saveSequence = 0;
  let destroyed = false;

  function emitStatus(status) {
    if (!destroyed) statusCallback(status);
  }

  function getData() {
    return { mode, text, strokes: cloneStrokes(strokes) };
  }

  function saveNow() {
    if (saveTimer !== null) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    const sequence = ++saveSequence;
    const snapshot = getData();
    emitStatus('儲存中…');
    try {
      Promise.resolve(saveCallback(snapshot)).then(() => {
        if (!destroyed && sequence === saveSequence) emitStatus('已同步');
      }).catch((error) => {
        console.error('Whiteboard save failed:', error);
        if (!destroyed && sequence === saveSequence) emitStatus('儲存失敗');
      });
    } catch (error) {
      console.error('Whiteboard save failed:', error);
      if (!destroyed && sequence === saveSequence) emitStatus('儲存失敗');
    }
  }

  function queueTextSave() {
    if (saveTimer !== null) clearTimeout(saveTimer);
    saveSequence += 1;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      saveNow();
    }, 450);
  }

  function updateModeUI() {
    modeButtons.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    });
    views.forEach((view) => {
      const active = view.dataset.view === mode;
      view.classList.toggle('is-active', active);
      view.setAttribute('aria-hidden', String(!active));
    });
  }

  function updateToolUI() {
    undoButton.disabled = undoStack.length === 0;
    clearButton.disabled = strokes.length === 0;
    eraserButton.setAttribute('aria-pressed', String(eraserMode));
  }

  COLORS.forEach((color, index) => {
    const button = document.createElement('button');
    button.className = 'mino-wbc__tool';
    button.type = 'button';
    button.dataset.color = color;
    button.setAttribute('aria-label', `筆色 ${index + 1} ${color}`);
    button.setAttribute('aria-pressed', String(color === selectedColor));
    const swatch = document.createElement('span');
    swatch.className = 'mino-wbc__swatch';
    swatch.style.setProperty('--swatch', color);
    button.appendChild(swatch);
    button.addEventListener('click', () => {
      selectedColor = color;
      eraserMode = false;
      colorTools.querySelectorAll('[data-color]').forEach((item) => {
        item.setAttribute('aria-pressed', String(item.dataset.color === selectedColor));
      });
      updateToolUI();
    });
    colorTools.appendChild(button);
  });

  WIDTHS.forEach((width, index) => {
    const button = document.createElement('button');
    button.className = 'mino-wbc__tool';
    button.type = 'button';
    button.dataset.width = String(width);
    button.setAttribute('aria-label', `筆觸${['細', '中', '粗'][index]}`);
    button.setAttribute('aria-pressed', String(width === selectedWidth));
    const mark = document.createElement('span');
    mark.className = 'mino-wbc__width-mark';
    mark.style.setProperty('--mark-size', `${width}px`);
    button.appendChild(mark);
    button.addEventListener('click', () => {
      selectedWidth = width;
      eraserMode = false;
      widthTools.querySelectorAll('[data-width]').forEach((item) => {
        item.setAttribute('aria-pressed', String(Number(item.dataset.width) === selectedWidth));
      });
      updateToolUI();
    });
    widthTools.appendChild(button);
  });

  root.querySelectorAll('[data-insert]').forEach((button) => {
    button.addEventListener('click', () => {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const insertion = button.dataset.insert;
      text = `${text.slice(0, start)}${insertion}${text.slice(end)}`;
      textarea.value = text;
      const cursor = start + insertion.length;
      textarea.focus();
      textarea.setSelectionRange(cursor, cursor);
      queueTextSave();
    });
  });

  textarea.addEventListener('input', () => {
    text = textarea.value;
    queueTextSave();
  });

  textarea.addEventListener('blur', () => {
    text = textarea.value;
    if (saveTimer !== null) saveNow();
  });

  window.addEventListener('pagehide', () => {
    if (saveTimer !== null) {
      text = textarea.value;
      saveNow();
    }
  });

  modeButtons.forEach((button) => {
    button.addEventListener('click', () => setMode(button.dataset.mode));
  });

  function rememberUndo() {
    undoStack.push(cloneStrokes(strokes));
    if (undoStack.length > MAX_UNDO) undoStack.shift();
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (event.clientX - rect.left) / (rect.width || 1))),
      Math.max(0, Math.min(1, (event.clientY - rect.top) / (rect.height || 1))),
    ];
  }

  function addPointerSamples(stroke, event) {
    let samples = [];
    if (typeof event.getCoalescedEvents === 'function') {
      try { samples = event.getCoalescedEvents(); } catch { samples = []; }
    }
    if (!samples || samples.length === 0) samples = [event];
    else samples.push(event);
    samples.forEach((sample) => {
      const point = canvasPoint(sample);
      const last = stroke.points[stroke.points.length - 1];
      if (!last || Math.abs(last[0] - point[0]) + Math.abs(last[1] - point[1]) > 0.00001) {
        stroke.points.push(point);
      }
    });
  }

  function strokePointsOnCanvas(stroke) {
    const rect = canvas.getBoundingClientRect();
    return stroke.points.map(([x, y]) => [x * rect.width, y * rect.height]);
  }

  function paintStroke(stroke) {
    const points = strokePointsOnCanvas(stroke);
    if (points.length === 0) return;
    canvasContext.beginPath();
    canvasContext.lineCap = 'round';
    canvasContext.lineJoin = 'round';
    canvasContext.lineWidth = stroke.width;
    canvasContext.strokeStyle = stroke.isEraser ? CANVAS_BACKGROUND : stroke.color;
    canvasContext.fillStyle = stroke.isEraser ? CANVAS_BACKGROUND : stroke.color;

    if (points.length === 1) {
      canvasContext.arc(points[0][0], points[0][1], stroke.width / 2, 0, Math.PI * 2);
      canvasContext.fill();
      return;
    }

    canvasContext.moveTo(points[0][0], points[0][1]);
    for (let index = 1; index < points.length; index += 1) {
      const current = points[index];
      const next = points[index + 1];
      if (!next) {
        canvasContext.lineTo(current[0], current[1]);
        continue;
      }
      const midX = (current[0] + next[0]) / 2;
      const midY = (current[1] + next[1]) / 2;
      canvasContext.quadraticCurveTo(current[0], current[1], midX, midY);
    }
    canvasContext.stroke();
  }

  function renderCanvas() {
    if (!canvasContext) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const pixelWidth = Math.max(1, Math.round(rect.width * dpr));
    const pixelHeight = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    canvasContext.setTransform(dpr, 0, 0, dpr, 0, 0);
    canvasContext.clearRect(0, 0, rect.width, rect.height);
    strokes.forEach(paintStroke);
    if (activePointer) paintStroke(activePointer);
  }

  function distanceToSegment(point, start, end) {
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
      ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / lengthSquared));
    const x = start[0] + t * dx;
    const y = start[1] + t * dy;
    return Math.hypot(point[0] - x, point[1] - y);
  }

  function nearestStrokeIndex(eraserStroke) {
    const eraserPoints = strokePointsOnCanvas(eraserStroke);
    let closestIndex = -1;
    let closestDistance = Infinity;

    strokes.forEach((stroke, index) => {
      const points = strokePointsOnCanvas(stroke);
      let distance = Infinity;
      eraserPoints.forEach((eraserPoint) => {
        if (points.length === 1) {
          distance = Math.min(distance, Math.hypot(eraserPoint[0] - points[0][0], eraserPoint[1] - points[0][1]));
        } else {
          for (let pointIndex = 1; pointIndex < points.length; pointIndex += 1) {
            distance = Math.min(distance, distanceToSegment(eraserPoint, points[pointIndex - 1], points[pointIndex]));
          }
        }
      });
      const tolerance = Math.max(18, (stroke.width + eraserStroke.width) * 1.5);
      if (distance <= tolerance && distance < closestDistance) {
        closestDistance = distance;
        closestIndex = index;
      }
    });
    return closestIndex;
  }

  function downsamplePoints(points, maxPoints = 300) {
    if (!Array.isArray(points) || points.length <= maxPoints) return points;
    const step = (points.length - 1) / (maxPoints - 1);
    const sampled = [];
    for (let i = 0; i < maxPoints; i += 1) {
      sampled.push(points[Math.round(i * step)]);
    }
    return sampled;
  }

  function startPointer(event) {
    if (event.button !== undefined && event.button !== 0) return;
    if (activePointer || !canvas.isConnected) return;
    event.preventDefault();
    rememberUndo();
    activePointerId = event.pointerId;
    activePointer = {
      color: eraserMode ? CANVAS_BACKGROUND : selectedColor,
      width: eraserMode ? Math.max(18, selectedWidth * 3) : selectedWidth,
      isEraser: eraserMode,
      points: [],
    };
    addPointerSamples(activePointer, event);
    try { canvas.setPointerCapture(event.pointerId); } catch {}
    renderCanvas();
    updateToolUI();
  }

  function movePointer(event) {
    if (!activePointer || event.pointerId !== activePointerId) return;
    event.preventDefault();
    addPointerSamples(activePointer, event);
    renderCanvas();
  }

  function finishPointer(event) {
    if (!activePointer) return;
    if (event && event.pointerId !== undefined && event.pointerId !== activePointerId) return;
    if (event && typeof event.clientX === 'number') addPointerSamples(activePointer, event);
    const finishedStroke = {
      ...activePointer,
      points: downsamplePoints(activePointer.points, 300),
    };
    activePointer = null;
    activePointerId = null;
    if (finishedStroke.isEraser) {
      const hitIndex = nearestStrokeIndex(finishedStroke);
      if (hitIndex >= 0) strokes.splice(hitIndex, 1);
      else strokes.push(finishedStroke);
    } else {
      strokes.push(finishedStroke);
    }
    renderCanvas();
    updateToolUI();
    saveNow();
  }

  canvas.addEventListener('pointerdown', startPointer);
  canvas.addEventListener('pointermove', movePointer);
  canvas.addEventListener('pointerup', finishPointer);
  canvas.addEventListener('pointercancel', finishPointer);
  canvas.addEventListener('lostpointercapture', finishPointer);

  eraserButton.addEventListener('click', () => {
    eraserMode = !eraserMode;
    updateToolUI();
  });

  undoButton.addEventListener('click', () => {
    if (undoStack.length === 0) return;
    strokes = undoStack.pop();
    renderCanvas();
    updateToolUI();
    saveNow();
  });

  clearButton.addEventListener('click', () => {
    if (strokes.length === 0) return;
    rememberUndo();
    strokes = [];
    renderCanvas();
    updateToolUI();
    saveNow();
  });

  function resize() {
    if (!destroyed) renderCanvas();
  }

  const resizeObserver = typeof ResizeObserver === 'function'
    ? new ResizeObserver(resize)
    : null;
  if (resizeObserver) resizeObserver.observe(canvas);
  window.addEventListener('resize', resize);

  function setMode(nextMode) {
    const normalized = normalizeMode(nextMode);
    if (mode === normalized) return;
    if (activePointer) finishPointer();
    mode = normalized;
    updateModeUI();
    resize();
    saveNow();
  }

  function setData(data = {}) {
    if (saveTimer !== null) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    saveSequence += 1;
    activePointer = null;
    mode = normalizeMode(data.mode);
    text = typeof data.text === 'string' ? data.text : '';
    strokes = normalizeStrokes(data.strokes);
    undoStack = [];
    textarea.value = text;
    updateModeUI();
    updateToolUI();
    resize();
    emitStatus('已同步');
  }

  function attachTo(newMountEl) {
    if (!newMountEl || typeof newMountEl.appendChild !== 'function') {
      throw new TypeError('attachTo requires a mount element.');
    }
    newMountEl.appendChild(root);
    resize();
    return controller;
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (saveTimer !== null) clearTimeout(saveTimer);
    saveTimer = null;
    resizeObserver?.disconnect();
    window.removeEventListener('resize', resize);
    root.remove();
  }

  function hasPendingChanges() {
    return saveTimer !== null || activePointer !== null;
  }

  const controller = { setData, getData, setMode, saveNow, attachTo, resize, destroy, hasPendingChanges };
  updateModeUI();
  updateToolUI();
  resize();
  emitStatus('已同步');
  return controller;
}
