// Unified keyboard + mouse input controller for Solstice XI.
// Supports WASD/Arrows, Space/Click Shoot-or-Tackle, E Pass, R Through-Ball,
// F/Right-Click Team Press, Q Player Switch, Shift Sprint, 1/2/3 Tactics, P Pause, M Mute.

import { VIEW } from './config.js';

export function createInput(canvas) {
  const keysDown = new Set();
  const keysJustPressed = new Set();

  let mouseX = VIEW.width * 0.5;
  let mouseY = VIEW.height * 0.5;
  let mouseActive = false;
  let leftDown = false;
  let rightDown = false;
  let leftJustPressed = false;
  let rightJustPressed = false;
  let lastClickPoint = null;

  function toLogicalCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
    const drawW = VIEW.width * scale;
    const drawH = VIEW.height * scale;
    const offsetX = rect.left + (rect.width - drawW) * 0.5;
    const offsetY = rect.top + (rect.height - drawH) * 0.5;
    return {
      x: Math.max(0, Math.min(VIEW.width, (clientX - offsetX) / (scale || 1))),
      y: Math.max(0, Math.min(VIEW.height, (clientY - offsetY) / (scale || 1))),
    };
  }

  function onKeyDown(ev) {
    const code = ev.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Tab'
    ) {
      ev.preventDefault();
    }
    if (!keysDown.has(code)) {
      keysJustPressed.add(code);
    }
    keysDown.add(code);
  }

  function onKeyUp(ev) {
    keysDown.delete(ev.code);
  }

  function onMouseMove(ev) {
    const pt = toLogicalCoords(ev.clientX, ev.clientY);
    mouseX = pt.x;
    mouseY = pt.y;
    mouseActive = true;
  }

  function onMouseDown(ev) {
    const pt = toLogicalCoords(ev.clientX, ev.clientY);
    mouseX = pt.x;
    mouseY = pt.y;
    mouseActive = true;
    if (ev.button === 0) {
      leftDown = true;
      leftJustPressed = true;
      lastClickPoint = pt;
    } else if (ev.button === 2) {
      rightDown = true;
      rightJustPressed = true;
    }
  }

  function onMouseUp(ev) {
    if (ev.button === 0) leftDown = false;
    else if (ev.button === 2) rightDown = false;
  }

  function onContextMenu(ev) {
    ev.preventDefault();
  }

  function onBlur() {
    keysDown.clear();
    keysJustPressed.clear();
    leftDown = false;
    rightDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  function consumeMetaActions() {
    const confirm = keysJustPressed.has('Enter') || keysJustPressed.has('Space');
    const pause = keysJustPressed.has('KeyP') || keysJustPressed.has('Escape');
    const mute = keysJustPressed.has('KeyM');
    const click = lastClickPoint;
    lastClickPoint = null;
    return { confirm, pause, mute, click, mouseX, mouseY };
  }

  function sampleMatchControls(controlledPlayer) {
    let moveX = 0;
    let moveY = 0;
    if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) moveX -= 1;
    if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) moveX += 1;
    if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) moveY -= 1;
    if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) moveY += 1;

    const moveLen = Math.hypot(moveX, moveY);
    if (moveLen > 1) {
      moveX /= moveLen;
      moveY /= moveLen;
    }

    // Aim uses keyboard direction when pressed, or mouse pointer vector when hovering/clicking.
    let aimX = moveX;
    let aimY = moveY;
    if (mouseActive && controlledPlayer && (leftDown || rightDown || moveLen < 0.1)) {
      const dx = mouseX - controlledPlayer.x;
      const dy = mouseY - controlledPlayer.y;
      const d = Math.hypot(dx, dy);
      if (d > 14) {
        aimX = dx / d;
        aimY = dy / d;
      }
    }

    let mentalitySelect = null;
    if (keysJustPressed.has('Digit1')) mentalitySelect = 0;
    else if (keysJustPressed.has('Digit2')) mentalitySelect = 1;
    else if (keysJustPressed.has('Digit3')) mentalitySelect = 2;

    const snapshot = {
      moveX,
      moveY,
      aimX,
      aimY,
      sprintHeld: keysDown.has('ShiftLeft') || keysDown.has('ShiftRight'),
      shootHeld: keysDown.has('Space') || leftDown,
      shootPressed: keysJustPressed.has('Space') || leftJustPressed,
      chipHeld: keysDown.has('KeyC'),
      passPressed: keysJustPressed.has('KeyE') || keysJustPressed.has('KeyJ') || rightJustPressed,
      throughPressed: keysJustPressed.has('KeyR') || keysJustPressed.has('KeyL'),
      pressHeld: keysDown.has('KeyF') || keysDown.has('KeyK') || rightDown,
      switchPressed: keysJustPressed.has('KeyQ') || keysJustPressed.has('Tab'),
      mentalitySelect,
      mouseX,
      mouseY,
      mouseActive,
    };

    keysJustPressed.clear();
    leftJustPressed = false;
    rightJustPressed = false;
    return snapshot;
  }

  function clearStepEdges() {
    keysJustPressed.clear();
    leftJustPressed = false;
    rightJustPressed = false;
    lastClickPoint = null;
  }

  return {
    consumeMetaActions,
    sampleMatchControls,
    clearStepEdges,
    getPointer: () => ({ x: mouseX, y: mouseY, active: mouseActive }),
  };
}
