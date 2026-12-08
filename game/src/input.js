// Unified keyboard + mouse input controller for Solstice XI.

import { VIEW } from './config.js';

export function createInput(canvas) {
  const down = new Set(), pressed = new Set(), prev = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);
  let mx = VIEW.width * 0.5, my = VIEW.height * 0.5, active = false, lDown = false, rDown = false, lPress = false, rPress = false, clickPt = null;

  const toLogical = (cx, cy) => {
    const r = canvas.getBoundingClientRect(), sc = Math.min(r.width / VIEW.width, r.height / VIEW.height) || 1;
    return { x: Math.max(0, Math.min(VIEW.width, (cx - (r.left + (r.width - VIEW.width * sc) * 0.5)) / sc)), y: Math.max(0, Math.min(VIEW.height, (cy - (r.top + (r.height - VIEW.height * sc) * 0.5)) / sc)) };
  };

  window.addEventListener('keydown', (e) => { if (prev.has(e.code)) e.preventDefault(); if (!down.has(e.code)) pressed.add(e.code); down.add(e.code); });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => { down.clear(); pressed.clear(); lDown = rDown = false; });
  canvas.addEventListener('mousemove', (e) => { const p = toLogical(e.clientX, e.clientY); mx = p.x; my = p.y; active = true; });
  canvas.addEventListener('mousedown', (e) => { const p = toLogical(e.clientX, e.clientY); mx = p.x; my = p.y; active = true; if (e.button === 0) { lDown = lPress = true; clickPt = p; } else if (e.button === 2) rDown = rPress = true; });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) lDown = false; else if (e.button === 2) rDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function consumeMetaActions() {
    const res = { confirm: pressed.has('Enter') || pressed.has('Space'), pause: pressed.has('KeyP') || pressed.has('Escape'), mute: pressed.has('KeyM'), click: clickPt, mouseX: mx, mouseY: my };
    clickPt = null; return res;
  }

  function sampleMatchControls(ctrl) {
    let moveX = (down.has('KeyD') || down.has('ArrowRight') ? 1 : 0) - (down.has('KeyA') || down.has('ArrowLeft') ? 1 : 0);
    let moveY = (down.has('KeyS') || down.has('ArrowDown') ? 1 : 0) - (down.has('KeyW') || down.has('ArrowUp') ? 1 : 0);
    const ml = Math.hypot(moveX, moveY); if (ml > 1) { moveX /= ml; moveY /= ml; }
    let aimX = moveX, aimY = moveY;
    if (active && ctrl && (lDown || rDown || ml < 0.1)) { const dx = mx - ctrl.x, dy = my - ctrl.y, d = Math.hypot(dx, dy); if (d > 14) { aimX = dx / d; aimY = dy / d; } }
    const snap = {
      moveX, moveY, aimX, aimY, sprintHeld: down.has('ShiftLeft') || down.has('ShiftRight'),
      shootHeld: down.has('Space') || lDown, shootPressed: pressed.has('Space') || lPress, chipHeld: down.has('KeyC'),
      passPressed: pressed.has('KeyE') || pressed.has('KeyJ') || rPress, throughPressed: pressed.has('KeyR') || pressed.has('KeyL'),
      pressHeld: down.has('KeyF') || down.has('KeyK') || rDown, switchPressed: pressed.has('KeyQ') || pressed.has('Tab'),
      mentalitySelect: pressed.has('Digit1') ? 0 : pressed.has('Digit2') ? 1 : pressed.has('Digit3') ? 2 : null,
      formationCycle: pressed.has('KeyT'), subPressed: pressed.has('KeyB'), replayPressed: pressed.has('KeyV'),
      mouseX: mx, mouseY: my, mouseActive: active,
    };
    pressed.clear(); lPress = rPress = false; return snap;
  }

  return { consumeMetaActions, sampleMatchControls, clearStepEdges: () => { pressed.clear(); lPress = rPress = false; clickPt = null; }, getPointer: () => ({ x: mx, y: my, active }) };
}
