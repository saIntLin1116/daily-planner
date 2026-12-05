// Unified Desktop HTML5 + Touch/Pencil Cross-Day & Inter-Event Slot Drag Controller
// Supports dragging task/chapter/misc cards into:
//   1) Calendar date cells (.cal-cell[data-date]):
//        - Hovering for DWELL_MS (700ms) auto-switches the center timeline to that date.
//        - Dropping directly on the date cell schedules it to that date (unassigned bucket).
//   2) Inter-event / bucket slots (.timeline-slot[data-bucket][data-after-event-id])
//      and exact before/after card positions (.tl-card[data-drag-task-id]):
//        - Shows live available gap & overflow warning while hovering over an inter-event gap.
//        - Allows sorting tasks freely before, between, or after multiple events in the same bucket.

const DWELL_MS = 700;
const TOUCH_LONG_PRESS_MS = 260;

export function createCrossDayDragController({
  calendarContainer,
  timelineContainer,
  getSelectedDate,
  onDwellSwitchDate,
  onDropToDate,
  onDropToSlot,
  onDragStateChange,
  onRequestCloseDrawers,
}) {
  let activeTaskId = null;
  let activeLabel = '';
  let activeMinutes = 0;
  let lastDragEndAt = 0;

  // Dwell timer state
  let dwellDateKey = null;
  let dwellTimer = null;
  let dwellCellEl = null;

  // Timeline hover state
  let hoveredBucketEl = null;
  let hoveredSlotEl = null;
  let hoveredIndicatorEl = null; // .tl-card or .tl-event-card showing the drop line
  let hoveredCardId = null;      // target task card id (null when targeting start/end of a slot)
  let hoveredPosition = 'end';   // 'start' | 'before' | 'after' | 'end'

  function clearDwell() {
    if (dwellTimer) {
      window.clearTimeout(dwellTimer);
      dwellTimer = null;
    }
    if (dwellCellEl) {
      dwellCellEl.classList.remove('is-dwell-hover', 'is-dwell-switched');
      dwellCellEl = null;
    }
    dwellDateKey = null;
  }

  function clearIndicator() {
    if (hoveredIndicatorEl) {
      hoveredIndicatorEl.classList.remove('is-drop-before', 'is-drop-after');
      hoveredIndicatorEl = null;
    }
    hoveredCardId = null;
    hoveredPosition = 'end';
  }

  function clearTimelineHover() {
    if (hoveredBucketEl) {
      hoveredBucketEl.classList.remove('is-drop-target');
      hoveredBucketEl = null;
    }
    if (hoveredSlotEl) {
      hoveredSlotEl.classList.remove('is-slot-drop-target', 'is-slot-would-overflow');
      hoveredSlotEl = null;
    }
    clearIndicator();
  }

  function setIndicator(el, edgeClass, cardId, position) {
    if (hoveredIndicatorEl && hoveredIndicatorEl !== el) {
      hoveredIndicatorEl.classList.remove('is-drop-before', 'is-drop-after');
    }
    hoveredIndicatorEl = el;
    hoveredCardId = cardId;
    hoveredPosition = position;
    if (el) {
      el.classList.toggle('is-drop-before', edgeClass === 'before');
      el.classList.toggle('is-drop-after', edgeClass === 'after');
    }
  }

  function setStatus(active, text = '', isWarning = false) {
    onDragStateChange?.(active, text, isWarning);
  }

  function handleHoverDateCell(cellEl) {
    const dateKey = cellEl?.dataset?.date || null;
    if (!dateKey) {
      clearDwell();
      return;
    }
    if (dwellDateKey === dateKey) {
      if (dwellCellEl !== cellEl) {
        if (dwellCellEl) dwellCellEl.classList.remove('is-dwell-hover');
        dwellCellEl = cellEl;
        dwellCellEl.classList.add('is-dwell-hover');
      }
      return;
    }

    clearDwell();
    dwellDateKey = dateKey;
    dwellCellEl = cellEl;
    dwellCellEl.classList.add('is-dwell-hover');

    const currentDate = getSelectedDate();
    if (dateKey === currentDate) {
      setStatus(true, `${dateKey}`);
      return;
    }

    setStatus(true, `即將切換至 ${dateKey}…`);
    dwellTimer = window.setTimeout(() => {
      dwellTimer = null;
      if (!activeTaskId || dwellDateKey !== dateKey) return;
      onRequestCloseDrawers?.();
      onDwellSwitchDate(dateKey);
      const refreshedCell = calendarContainer.querySelector(`.cal-cell[data-date="${dateKey}"]`);
      if (refreshedCell) {
        dwellCellEl = refreshedCell;
        refreshedCell.classList.remove('is-dwell-hover');
        refreshedCell.classList.add('is-dwell-switched');
      }
      setStatus(true, `已切換至 ${dateKey}`);
      if (navigator.vibrate) navigator.vibrate(18);
    }, DWELL_MS);
  }

  function findClosestSlotInBucket(bucketEl, clientY) {
    const slots = [...bucketEl.querySelectorAll('.timeline-slot[data-bucket]')];
    if (slots.length === 0) return null;
    let best = slots[0];
    let bestDist = Infinity;
    for (const s of slots) {
      const r = s.getBoundingClientRect();
      const dist = clientY < r.top ? r.top - clientY : (clientY > r.bottom ? clientY - r.bottom : 0);
      if (dist < bestDist) {
        bestDist = dist;
        best = s;
      }
    }
    return best;
  }

  function handleHoverTimeline(targetEl, clientY) {
    clearDwell();

    const bucketEl = targetEl?.closest?.('.timeline-bucket[data-bucket]');
    if (!bucketEl) {
      clearTimelineHover();
      return;
    }

    const eventEl = targetEl?.closest?.('.tl-event-card');
    let slotEl = null;
    let handledByEvent = false;

    // 1. Direct hover over a fixed Event card: top half -> above event; bottom half -> below event!
    if (eventEl && bucketEl.contains(eventEl)) {
      const rect = eventEl.getBoundingClientRect();
      const isTopHalf = clientY < rect.top + rect.height / 2;
      const adjacentSlot = isTopHalf ? eventEl.previousElementSibling : eventEl.nextElementSibling;
      if (adjacentSlot?.matches?.('.timeline-slot[data-bucket]')) {
        slotEl = adjacentSlot;
        handledByEvent = true;
        setIndicator(
          eventEl,
          isTopHalf ? 'before' : 'after',
          null,
          isTopHalf ? 'end' : 'start',
        );
      }
    }

    // 2. Otherwise locate the exact slot (or closest slot when hovering bucket padding/gaps)
    if (!slotEl) {
      slotEl = targetEl?.closest?.('.timeline-slot[data-bucket]')
        || findClosestSlotInBucket(bucketEl, clientY);
    }

    if (!slotEl) {
      clearTimelineHover();
      return;
    }

    // Update bucket highlight
    if (hoveredBucketEl !== bucketEl) {
      if (hoveredBucketEl) hoveredBucketEl.classList.remove('is-drop-target');
      hoveredBucketEl = bucketEl;
      hoveredBucketEl.classList.add('is-drop-target');
    }

    // Update slot highlight + live gap overflow preview
    if (hoveredSlotEl !== slotEl) {
      if (hoveredSlotEl) {
        hoveredSlotEl.classList.remove('is-slot-drop-target', 'is-slot-would-overflow');
      }
      hoveredSlotEl = slotEl;
      hoveredSlotEl.classList.add('is-slot-drop-target');
    }

    // Check if dropping into this inter-event gap would overflow
    const gapMinutes = slotEl.dataset.gapMinutes !== undefined && slotEl.dataset.gapMinutes !== ''
      ? Number(slotEl.dataset.gapMinutes)
      : null;
    const usedMinutes = Number(slotEl.dataset.usedMinutes || 0);
    const alreadyInSlot = Boolean(slotEl.querySelector(`.tl-card[data-drag-task-id="${activeTaskId}"]`));
    const projectedMinutes = alreadyInSlot ? usedMinutes : usedMinutes + activeMinutes;

    if (gapMinutes !== null && Number.isFinite(gapMinutes)) {
      if (projectedMinutes > gapMinutes) {
        hoveredSlotEl.classList.add('is-slot-would-overflow');
        const over = projectedMinutes - gapMinutes;
        setStatus(
          true,
          `⚠ 空檔 ${gapMinutes} 分 · 放入後 ${projectedMinutes} 分（超出 ${over} 分）`,
          true,
        );
      } else {
        hoveredSlotEl.classList.remove('is-slot-would-overflow');
        const remain = gapMinutes - projectedMinutes;
        const msg = activeMinutes > 0
          ? `空檔 ${gapMinutes} 分 · 剩餘 ${remain} 分`
          : `空檔 ${gapMinutes} 分`;
        setStatus(true, msg, false);
      }
    } else {
      hoveredSlotEl.classList.remove('is-slot-would-overflow');
      setStatus(true, `${activeLabel}`, false);
    }

    // 3. Continuous zero-dead-zone snapping between sibling task cards in this slot!
    if (!handledByEvent) {
      const siblingCards = [...slotEl.querySelectorAll('.tl-card[data-drag-task-id]')]
        .filter((card) => card.dataset.dragTaskId !== activeTaskId);

      if (siblingCards.length === 0) {
        clearIndicator();
      } else {
        let targetCard = null;
        for (const card of siblingCards) {
          const rect = card.getBoundingClientRect();
          if (clientY < rect.top + rect.height / 2) {
            targetCard = card;
            break;
          }
        }
        if (targetCard) {
          setIndicator(targetCard, 'before', targetCard.dataset.dragTaskId, 'before');
        } else {
          const lastCard = siblingCards[siblingCards.length - 1];
          setIndicator(lastCard, 'after', lastCard.dataset.dragTaskId, 'after');
        }
      }
    }
  }

  function endDrag() {
    activeTaskId = null;
    activeLabel = '';
    activeMinutes = 0;
    lastDragEndAt = Date.now();
    clearDwell();
    clearTimelineHover();
    document.querySelectorAll('.is-dragging').forEach((el) => el.classList.remove('is-dragging'));
    document.body.classList.remove('mino-is-dragging');
    setStatus(false, '', false);
  }

  // ===================== DESKTOP HTML5 DRAG & DROP =====================
  document.addEventListener('dragstart', (e) => {
    const source = e.target?.closest?.('[data-drag-task-id]');
    if (!source) return;
    if (e.target.closest('button, input, textarea, select, a')) {
      e.preventDefault();
      return;
    }
    activeTaskId = source.dataset.dragTaskId;
    activeLabel = source.dataset.dragLabel || '待辦項目';
    activeMinutes = Number(source.dataset.dragMinutes || 0) || 0;
    source.classList.add('is-dragging');
    document.body.classList.add('mino-is-dragging');
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', activeTaskId);
    }
    const durNote = activeMinutes > 0 ? ` (${activeMinutes}m)` : '';
    setStatus(true, `拖曳中：${activeLabel}${durNote}`);
  });

  document.addEventListener('dragend', () => {
    if (activeTaskId) endDrag();
  });

  // Delegated handlers on Calendar container
  calendarContainer.addEventListener('dragover', (e) => {
    if (!activeTaskId) return;
    const cell = e.target?.closest?.('.cal-cell[data-date]');
    if (!cell) {
      clearDwell();
      return;
    }
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    clearTimelineHover();
    handleHoverDateCell(cell);
  });

  calendarContainer.addEventListener('dragleave', (e) => {
    if (!activeTaskId) return;
    if (!calendarContainer.contains(e.relatedTarget)) {
      clearDwell();
    }
  });

  calendarContainer.addEventListener('drop', (e) => {
    if (!activeTaskId) return;
    const cell = e.target?.closest?.('.cal-cell[data-date]');
    if (!cell) return;
    e.preventDefault();
    const taskId = activeTaskId;
    const dateKey = cell.dataset.date;
    endDrag();
    onDropToDate(taskId, dateKey);
  });

  // Delegated handlers on Center Timeline container (supports slots + card before/after sorting!)
  timelineContainer.addEventListener('dragover', (e) => {
    if (!activeTaskId) return;
    const bucket = e.target?.closest?.('.timeline-bucket[data-bucket]');
    if (!bucket) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    handleHoverTimeline(e.target, e.clientY);
  });

  timelineContainer.addEventListener('dragleave', (e) => {
    if (!activeTaskId) return;
    if (!timelineContainer.contains(e.relatedTarget)) {
      clearTimelineHover();
    }
  });

  timelineContainer.addEventListener('drop', (e) => {
    if (!activeTaskId) return;
    if (!hoveredSlotEl) {
      handleHoverTimeline(e.target, e.clientY);
    }
    if (!hoveredSlotEl) return;
    e.preventDefault();

    const payload = {
      taskId: activeTaskId,
      bucket: hoveredSlotEl.dataset.bucket,
      afterEventId: hoveredSlotEl.dataset.afterEventId || '',
      targetCardId: hoveredCardId || null,
      position: hoveredPosition || 'end',
    };
    endDrag();
    onDropToSlot(payload);
  });

  // ===================== TOUCH / IPAD POINTER DRAG =====================
  let touchTimer = null;
  let touchDragging = false;
  let touchPointerId = null;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchGhostEl = null;
  let touchSourceEl = null;

  function cancelTouchTimer() {
    if (touchTimer) {
      window.clearTimeout(touchTimer);
      touchTimer = null;
    }
  }

  function removeGhost() {
    if (touchGhostEl) {
      touchGhostEl.remove();
      touchGhostEl = null;
    }
  }

  function startTouchDrag(source, clientX, clientY, pointerId) {
    touchDragging = true;
    touchPointerId = pointerId;
    touchSourceEl = source;
    activeTaskId = source.dataset.dragTaskId;
    activeLabel = source.dataset.dragLabel || '待辦項目';
    activeMinutes = Number(source.dataset.dragMinutes || 0) || 0;
    source.classList.add('is-dragging');
    document.body.classList.add('mino-is-dragging');

    removeGhost();
    touchGhostEl = document.createElement('div');
    touchGhostEl.className = 'mino-drag-ghost';
    touchGhostEl.textContent = activeMinutes > 0 ? `${activeLabel} (${activeMinutes}m)` : activeLabel;
    touchGhostEl.style.transform = `translate3d(${clientX - 60}px, ${clientY - 24}px, 0)`;
    document.body.append(touchGhostEl);

    if (navigator.vibrate) navigator.vibrate(15);
    setStatus(true, `拖曳中：${activeLabel}`);
  }

  function cleanupTouchDrag() {
    cancelTouchTimer();
    removeGhost();
    touchDragging = false;
    touchPointerId = null;
    touchSourceEl = null;
    endDrag();
  }

  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    const source = e.target?.closest?.('[data-drag-task-id]');
    if (!source) return;
    const isHandle = Boolean(e.target?.closest?.('.drag-handle'));
    if (!isHandle && e.target.closest('button, input, textarea, select, a')) return;

    touchStartX = e.clientX;
    touchStartY = e.clientY;
    cancelTouchTimer();

    if (isHandle) {
      e.preventDefault();
      startTouchDrag(source, e.clientX, e.clientY, e.pointerId);
    } else {
      touchTimer = window.setTimeout(() => {
        touchTimer = null;
        startTouchDrag(source, touchStartX, touchStartY, e.pointerId);
      }, TOUCH_LONG_PRESS_MS);
    }
  });

  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    if (!touchDragging) {
      if (touchTimer && Math.hypot(e.clientX - touchStartX, e.clientY - touchStartY) > 10) {
        cancelTouchTimer();
      }
      return;
    }
    if (e.pointerId !== touchPointerId) return;
    e.preventDefault();

    if (touchGhostEl) {
      touchGhostEl.style.transform = `translate3d(${e.clientX - 60}px, ${e.clientY - 24}px, 0)`;
    }

    if (touchSourceEl?.closest?.('#left-drawer.is-open') && e.clientX > window.innerWidth * 0.55) {
      onRequestCloseDrawers?.();
    } else if (touchSourceEl?.closest?.('#right-drawer.is-open') && e.clientX < window.innerWidth * 0.45) {
      onRequestCloseDrawers?.();
    }

    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const calCell = hit?.closest?.('.cal-cell[data-date]');
    if (calCell && calendarContainer.contains(calCell)) {
      clearTimelineHover();
      handleHoverDateCell(calCell);
      return;
    }
    if (hit && timelineContainer.contains(hit)) {
      handleHoverTimeline(hit, e.clientY);
      return;
    }
    clearDwell();
    clearTimelineHover();
  }, { passive: false });

  document.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    cancelTouchTimer();
    if (!touchDragging || e.pointerId !== touchPointerId) return;
    const taskId = activeTaskId;
    const dropDate = dwellDateKey;
    const dropSlotPayload = hoveredSlotEl
      ? {
        taskId,
        bucket: hoveredSlotEl.dataset.bucket,
        afterEventId: hoveredSlotEl.dataset.afterEventId || '',
        targetCardId: hoveredCardId || null,
        position: hoveredPosition || 'end',
      }
      : null;

    cleanupTouchDrag();
    if (taskId) {
      if (dropSlotPayload) onDropToSlot(dropSlotPayload);
      else if (dropDate) onDropToDate(taskId, dropDate);
    }
  });

  document.addEventListener('pointercancel', () => {
    cancelTouchTimer();
    if (touchDragging) cleanupTouchDrag();
  });

  return {
    wasRecentlyDragging: () => Date.now() - lastDragEndAt < 280,
  };
}
