// Unified keyboard + mouse input controller for Solstice XI.
// WASD/Arrows Move, Space/Click Shoot or Tackle, E Pass, R Through-Ball,
// F/Right-Click Press, Q/Tab Switch, Shift Sprint, 1-3 Tactics, T Formation, P Pause, M Mute.

import { VIEW } from './config.js';

export function createInput(canvas) {
  const down = new Set(), pressed = new Set();
  let mx = VIEW.width * 0.5, my = VIEW.height * 0.5, active = false;
  let lDown = false, rDown = false, lPress = false, rPress = false, clickPt = null;

  function toLogical(cx, cy) {
    const r = canvas.getBoundingClientRect();
    const sc = Math.min(r.width / VIEW.width, r.height / VIEW.height) || 1;
    return {
      x: Math.max(0, Math.min(VIEW.width, (cx - (r.left + (r.width - VIEW.width * sc) * 0.5)) / sc)),
      y: Math.max(0, Math.min(VIEW.height, (cy - (r.top + (r.height - VIEW.height * sc) * 0.5)) / sc)),
    };
  }

  const preventCodes = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);
  window.addEventListener('keydown', (ev) => {
    if (preventCodes.has(ev.code)) ev.preventDefault();
    if (!down.has(ev.code)) pressed.add(ev.code);
    down.add(ev.code);
  });
  window.addEventListener('keyup', (ev) => down.delete(ev.code));
  window.addEventListener('blur', () => { down.clear(); pressed.clear(); lDown = false; rDown = false; });
  canvas.addEventListener('mousemove', (ev) => { const p = toLogical(ev.clientX, ev.clientY); mx = p.x; my = p.y; active = true; });
  canvas.addEventListener('mousedown', (ev) => {
    const p = toLogical(ev.clientX, ev.clientY); mx = p.x; my = p.y; active = true;
    if (ev.button === 0) { lDown = true; lPress = true; clickPt = p; }
    else if (ev.button === 2) { rDown = true; rPress = true; }
  });
  window.addEventListener('mouseup', (ev) => { if (ev.button === 0) lDown = false; else if (ev.button === 2) rDown = false; });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  function consumeMetaActions() {
    const res = {
      confirm: pressed.has('Enter') || pressed.has('Space'),
      pause: pressed.has('KeyP') || pressed.has('Escape'),
      mute: pressed.has('KeyM'),
      click: clickPt, mouseX: mx, mouseY: my,
    };
    clickPt = null;
    return res;
  }

  function sampleMatchControls(controlled) {
    let moveX = (down.has('KeyD') || down.has('ArrowRight') ? 1 : 0) - (down.has('KeyA') || down.has('ArrowLeft') ? 1 : 0);
    let moveY = (down.has('KeyS') || down.has('ArrowDown') ? 1 : 0) - (down.has('KeyW') || down.has('ArrowUp') ? 1 : 0);
    const mLen = Math.hypot(moveX, moveY);
    if (mLen > 1) { moveX /= mLen; moveY /= mLen; }

    let aimX = moveX, aimY = moveY;
    if (active && controlled && (lDown || rDown || mLen < 0.1)) {
      const dx = mx - controlled.x, dy = my - controlled.y, d = Math.hypot(dx, dy);
      if (d > 14) { aimX = dx / d; aimY = dy / d; }
    }

    const snap = {
      moveX, moveY, aimX, aimY,
      sprintHeld: down.has('ShiftLeft') || down.has('ShiftRight'),
      shootHeld: down.has('Space') || lDown,
      shootPressed: pressed.has('Space') || lPress,
      chipHeld: down.has('KeyC'),
      passPressed: pressed.has('KeyE') || pressed.has('KeyJ') || rPress,
      throughPressed: pressed.has('KeyR') || pressed.has('KeyL'),
      pressHeld: down.has('KeyF') || down.has('KeyK') || rDown,
      switchPressed: pressed.has('KeyQ') || pressed.has('Tab'),
      mentalitySelect: pressed.has('Digit1') ? 0 : pressed.has('Digit2') ? 1 : pressed.has('Digit3') ? 2 : null,
      formationCycle: pressed.has('KeyT'),
      mouseX: mx, mouseY: my, mouseActive: active,
    };
    pressed.clear(); lPress = false; rPress = false;
    return snap;
  }

  return {
    consumeMetaActions,
    sampleMatchControls,
    clearStepEdges: () => { pressed.clear(); lPress = false; rPress = false; clickPt = null; },
    getPointer: () => ({ x: mx, y: my, active }),
  };
}
