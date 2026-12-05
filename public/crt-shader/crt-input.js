'use strict';

// SVG filters move pixels, but browser hit testing still uses the unfiltered
// rectangles. Route physical screen positions through the shader's UV equation.
// Keep trusted events/defaults whenever the native target is already correct.
window.installCRTInput = ({ enabled, toSource, surface }) => {
  const installed = new WeakSet();
  const forwarded = new WeakSet();
  const captured = new Map();
  let hovered = null;

  function documentOffset(doc) {
    let x = 0;
    let y = 0;
    let frame = doc.defaultView.frameElement;
    while (frame) {
      const rect = frame.getBoundingClientRect();
      x += rect.left + frame.clientLeft;
      y += rect.top + frame.clientTop;
      frame = frame.ownerDocument.defaultView.frameElement;
    }
    return { x, y };
  }

  function locate(x, y, doc = document) {
    const target = doc.elementFromPoint(x, y);
    if (!target) return null;
    if (target.tagName === 'IFRAME') {
      try {
        const child = target.contentDocument;
        if (child) {
          const rect = target.getBoundingClientRect();
          return locate(x - rect.left - target.clientLeft, y - rect.top - target.clientTop, child);
        }
      } catch { /* Cross-origin frames retain their native behavior. */ }
    }
    return { target, x, y };
  }

  function send(target, type, original, point, extra = {}) {
    const view = target.ownerDocument.defaultView;
    const Constructor = type.startsWith('pointer') ? view.PointerEvent :
      type === 'wheel' ? view.WheelEvent : view.MouseEvent;
    const event = new Constructor(type, {
      bubbles: true, cancelable: true, composed: true, view,
      clientX: point.x, clientY: point.y,
      screenX: original.screenX, screenY: original.screenY,
      button: original.button, buttons: original.buttons, detail: original.detail,
      ctrlKey: original.ctrlKey, shiftKey: original.shiftKey,
      altKey: original.altKey, metaKey: original.metaKey,
      pointerId: original.pointerId, pointerType: original.pointerType,
      isPrimary: original.isPrimary, pressure: original.pressure,
      width: original.width, height: original.height,
      deltaX: original.deltaX, deltaY: original.deltaY, deltaMode: original.deltaMode,
      ...extra,
    });
    forwarded.add(event);
    return target.dispatchEvent(event);
  }

  function updateHover(hit, original) {
    const target = hit?.target || null;
    if (hovered === target) return;
    const oldChain = [];
    const newChain = [];
    for (let node = hovered; node; node = node.parentElement) oldChain.push(node);
    for (let node = target; node; node = node.parentElement) newChain.push(node);
    if (hovered) {
      const offset = documentOffset(hovered.ownerDocument);
      const point = { x: hit?.x ?? -offset.x, y: hit?.y ?? -offset.y };
      send(hovered, 'pointerout', original, point, { relatedTarget: target });
      for (const node of oldChain) {
        if (newChain.includes(node)) break;
        send(node, 'pointerleave', original, point, { bubbles: false, relatedTarget: target });
      }
    }
    if (target) {
      send(target, 'pointerover', original, hit, { relatedTarget: hovered });
      for (const node of newChain.reverse()) {
        if (!oldChain.includes(node)) send(node, 'pointerenter', original, hit, { bubbles: false, relatedTarget: hovered });
      }
    }
    hovered = target;
  }

  function route(event, doc) {
    if (!enabled() || !event.isTrusted || forwarded.has(event) || surface.contains(event.target)) return;
    // Keyboard activation and programmatic clicks already address the right node.
    if (['click', 'dblclick'].includes(event.type) && event.detail === 0) return;
    const offset = documentOffset(doc);
    const point = toSource(event.clientX + offset.x, event.clientY + offset.y);
    let hit = locate(point.x, point.y);
    const capture = captured.get(event.pointerId);
    if (capture?.isConnected) {
      const captureOffset = documentOffset(capture.ownerDocument);
      hit = { target: capture, x: point.x - captureOffset.x, y: point.y - captureOffset.y };
    }
    if (event.type === 'pointermove' && !capture) updateHover(hit, event);
    if (!hit || surface.contains(hit.target)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (hit.target === event.target || capture === event.target) {
      // Existing canvas movement/tilt/drag handlers receive undistorted coords.
      for (const [key, value] of Object.entries({ clientX: hit.x, clientY: hit.y,
        pageX: hit.x + doc.defaultView.scrollX, pageY: hit.y + doc.defaultView.scrollY })) {
        Object.defineProperty(event, key, { configurable: true, value });
      }
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.type === 'pointerdown') {
      hit.target.closest('button, a[href], input, textarea, select, [tabindex]')?.focus({ preventScroll: true });
    }
    const accepted = send(hit.target, event.type, event, hit);
    if (event.type === 'wheel' && accepted) {
      // Synthetic wheels do not perform native scrolling. Preserve normal app,
      // iframe and Notepad scrolling when no application handler consumes them.
      for (let node = hit.target; node; node = node.parentElement) {
        const style = node.ownerDocument.defaultView.getComputedStyle(node);
        if (/(auto|scroll)/.test(style.overflowY + style.overflowX) &&
            (node.scrollHeight > node.clientHeight || node.scrollWidth > node.clientWidth)) {
          const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? node.clientHeight : 1;
          node.scrollBy(event.deltaX * unit, event.deltaY * unit);
          return;
        }
      }
      hit.target.ownerDocument.defaultView.scrollBy(event.deltaX, event.deltaY);
    }
  }

  function install(doc) {
    if (!doc || installed.has(doc)) return;
    installed.add(doc);
    const view = doc.defaultView;
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click', 'dblclick', 'wheel']) {
      view.addEventListener(type, event => route(event, doc), { capture: true, passive: false });
    }
    // Ignore native boundary events for the old rectangles; updateHover emits
    // boundary events for the curved image instead (Bonzi preloads, art tilt).
    for (const type of ['pointerenter', 'pointerleave', 'pointerover', 'pointerout']) {
      view.addEventListener(type, event => {
        if (enabled() && event.isTrusted && !surface.contains(event.target)) {
          if (event.type === 'pointerout' && !event.relatedTarget) updateHover(null, event);
          event.stopImmediatePropagation();
        }
      }, true);
    }
    view.addEventListener('gotpointercapture', event => captured.set(event.pointerId, event.target), true);
    view.addEventListener('lostpointercapture', event => captured.delete(event.pointerId), true);
    // Existing touch carousels keep native scrolling and their swipe listeners.
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
      view.addEventListener(type, event => {
        if (!enabled() || !event.isTrusted || surface.contains(event.target)) return;
        const offset = documentOffset(doc);
        for (const list of ['touches', 'changedTouches', 'targetTouches']) {
          const touches = Array.from(event[list], touch => {
            const point = toSource(touch.clientX + offset.x, touch.clientY + offset.y);
            return new view.Touch({
              identifier: touch.identifier, target: touch.target,
              clientX: point.x - offset.x, clientY: point.y - offset.y,
              pageX: point.x - offset.x + view.scrollX, pageY: point.y - offset.y + view.scrollY,
              screenX: touch.screenX, screenY: touch.screenY,
            });
          });
          Object.defineProperty(event, list, { configurable: true, value: touches });
        }
      }, { capture: true, passive: true });
    }
  }
  install(document);
  for (const frame of document.querySelectorAll('iframe')) {
    const connect = () => {
      try { install(frame.contentDocument); } catch { /* Same-origin frames only. */ }
    };
    frame.addEventListener('load', connect);
    connect();
  }
};
