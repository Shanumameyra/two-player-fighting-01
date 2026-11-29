// Two players on one keyboard. Held keys give each fighter a direction and a block; presses
// (punch, kick, special, jump, confirm, pause) are queued as one-shot flags and taken once by
// the loop, so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const P1_LEFT = new Set(['KeyA']);
const P1_RIGHT = new Set(['KeyD']);
const P1_JUMP = new Set(['KeyW']);
const P1_BLOCK = new Set(['KeyS']);
const P1_PUNCH = new Set(['KeyF']);
const P1_KICK = new Set(['KeyG']);
const P1_SPECIAL = new Set(['KeyH']);

const P2_LEFT = new Set(['ArrowLeft']);
const P2_RIGHT = new Set(['ArrowRight']);
const P2_JUMP = new Set(['ArrowUp']);
const P2_BLOCK = new Set(['ArrowDown']);
const P2_PUNCH = new Set(['KeyJ']);
const P2_KICK = new Set(['KeyK']);
const P2_SPECIAL = new Set(['KeyL']);

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

function blankPad() {
  return { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
}

export function createInput(target) {
  const pad1 = blankPad();
  const pad2 = blankPad();
  let actions = 0;

  function press(pad, field) {
    pad[field] = true;
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (P1_LEFT.has(code)) pad1.left = true;
    else if (P1_RIGHT.has(code)) pad1.right = true;
    else if (P1_JUMP.has(code)) { if (!event.repeat) press(pad1, 'jump'); }
    else if (P1_BLOCK.has(code)) pad1.block = true;
    else if (P1_PUNCH.has(code)) { if (!event.repeat) press(pad1, 'punch'); }
    else if (P1_KICK.has(code)) { if (!event.repeat) press(pad1, 'kick'); }
    else if (P1_SPECIAL.has(code)) { if (!event.repeat) press(pad1, 'special'); }
    else if (P2_LEFT.has(code)) pad2.left = true;
    else if (P2_RIGHT.has(code)) pad2.right = true;
    else if (P2_JUMP.has(code)) { if (!event.repeat) press(pad2, 'jump'); }
    else if (P2_BLOCK.has(code)) pad2.block = true;
    else if (P2_PUNCH.has(code)) { if (!event.repeat) press(pad2, 'punch'); }
    else if (P2_KICK.has(code)) { if (!event.repeat) press(pad2, 'kick'); }
    else if (P2_SPECIAL.has(code)) { if (!event.repeat) press(pad2, 'special'); }
    else if (CONFIRM.has(code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (MUTE.has(code)) { if (!event.repeat) actions |= ACTION_MUTE; }
    else return;
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    const code = event.code;
    if (P1_LEFT.has(code)) pad1.left = false;
    else if (P1_RIGHT.has(code)) pad1.right = false;
    else if (P1_BLOCK.has(code)) pad1.block = false;
    else if (P2_LEFT.has(code)) pad2.left = false;
    else if (P2_RIGHT.has(code)) pad2.right = false;
    else if (P2_BLOCK.has(code)) pad2.block = false;
  });

  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    pad1.left = pad1.right = pad1.block = false;
    pad2.left = pad2.right = pad2.block = false;
  });

  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The two pads, each with held directions and one-shot presses. */
    pads: [pad1, pad2],
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Clear one-shot presses without reading them (a fresh round starts clean). */
    clearPresses() {
      for (const pad of [pad1, pad2]) {
        pad.jump = pad.punch = pad.kick = pad.special = false;
      }
      actions = 0;
    },
  };
}

/** A scripted pad for the screenshot scenes: the same shape as a live pad, driven by code. */
export function createScriptedPad() {
  const pad = blankPad();
  return {
    pad,
    set(next) {
      pad.left = !!next.left;
      pad.right = !!next.right;
      pad.jump = !!next.jump;
      pad.block = !!next.block;
      pad.punch = !!next.punch;
      pad.kick = !!next.kick;
      pad.special = !!next.special;
    },
    clear() {
      pad.left = pad.right = pad.jump = pad.block = pad.punch = pad.kick = pad.special = false;
    },
  };
}
