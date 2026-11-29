// Drawing only: the match state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The stage is a sunset arena: gradient sky, a low sun, mountain ridges, stone
// pillars, torches with flickering flames, and a tiled floor. The fighters are drawn as
// vector figures, each pose built from its state, so a punch, a block and a knockout all
// read at a glance. Text that holds a number is rebuilt only when the number changes, so
// a frame allocates nothing.

import { FIELD, FONT, HEALTH, MATCH, METER, PALETTE } from './config.js';
import { FIGHTER_BLOCK, FIGHTER_HIT, FIGHTER_KO, FIGHTER_WIN } from './fighter.js';
import { PHASE_BANNER, PHASE_FIGHT, PHASE_INTRO, PHASE_KO, PHASE_MATCH } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const timerLabel = cachedLabel('');
  const recordLabel = cachedLabel('Record  ');
  const ghost = [HEALTH.max, HEALTH.max];
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}|${weight ?? ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function limb(x1, y1, x2, y2, width, color) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }

  function circle(x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  /** The sunset arena: sky, sun, ridges, pillars, torches and floor. `time` flickers flames. */
  function drawStage(time) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.45, PALETTE.skyMid);
    gradient.addColorStop(0.75, PALETTE.skyLow);
    gradient.addColorStop(1, PALETTE.floor);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    circle(640, 430, 120, PALETTE.sun);
    circle(640, 430, 96, 'rgba(255, 209, 102, 0.55)');

    context.fillStyle = PALETTE.mountainFar;
    context.beginPath();
    context.moveTo(0, 560);
    context.lineTo(180, 420);
    context.lineTo(360, 540);
    context.lineTo(560, 400);
    context.lineTo(760, 545);
    context.lineTo(980, 415);
    context.lineTo(1160, 540);
    context.lineTo(1280, 470);
    context.lineTo(1280, 620);
    context.lineTo(0, 620);
    context.closePath();
    context.fill();

    context.fillStyle = PALETTE.mountainNear;
    context.beginPath();
    context.moveTo(0, 620);
    context.lineTo(0, 560);
    context.lineTo(240, 500);
    context.lineTo(520, 575);
    context.lineTo(820, 495);
    context.lineTo(1080, 570);
    context.lineTo(1280, 510);
    context.lineTo(1280, 620);
    context.closePath();
    context.fill();

    for (const x of [70, 1210]) {
      context.fillStyle = PALETTE.pillar;
      context.fillRect(x - 26, 300, 52, 320);
      context.fillStyle = PALETTE.pillarTop;
      context.fillRect(x - 34, 282, 68, 24);
      context.fillStyle = PALETTE.torchFlame;
      const flicker = Math.sin(time * 9 + x) * 3;
      context.beginPath();
      context.moveTo(x - 10, 282);
      context.quadraticCurveTo(x + flicker, 246, x, 232 + flicker);
      context.quadraticCurveTo(x - flicker, 246, x + 10, 282);
      context.closePath();
      context.fill();
    }

    context.fillStyle = PALETTE.floor;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.strokeStyle = PALETTE.floorLine;
    context.lineWidth = 2;
    for (let x = 40; x < FIELD.width; x += 120) {
      context.beginPath();
      context.moveTo(x, FIELD.groundY);
      context.lineTo(x - 30, FIELD.height);
      context.stroke();
    }
    context.beginPath();
    context.moveTo(0, FIELD.groundY + 34);
    context.lineTo(FIELD.width, FIELD.groundY + 34);
    context.stroke();
  }

  /**
   * One fighter, drawn from its state. Origin at the feet, facing +x. Kestrel is lean with a
   * headband and a trailing scarf; Bramble is broad with spiked shoulders and a mohawk.
   */
  function drawFighter(fighter, time) {
    const h = fighter.height;
    const isKestrel = fighter.kind === 'kestrel';
    const main = isKestrel ? PALETTE.kestrel : PALETTE.bramble;
    const dark = isKestrel ? PALETTE.kestrelDark : PALETTE.brambleDark;
    const trim = isKestrel ? PALETTE.kestrelTrim : PALETTE.brambleTrim;
    const state = fighter.state;
    const facing = fighter.facing;

    context.save();
    context.translate(fighter.x, fighter.y);
    context.scale(facing, 1);

    // Ground shadow.
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(0, 4, fighter.width * 0.75, 9, 0, 0, Math.PI * 2);
    context.fill();

    if (state === FIGHTER_KO) {
      // Lying flat on the floor, head away from the winner.
      context.rotate(-Math.PI / 2 + 0.08);
      context.translate(0, 0);
    }

    const bob = state === 'idle' || state === 'walk' ? Math.sin(time * 3 + fighter.id * 2) * 2 : 0;
    const crouch = state === FIGHTER_BLOCK ? 14 : 0;
    const lean = state === FIGHTER_HIT ? -0.22 : state === 'punch' ? 0.16 : state === 'kick' ? 0.1 : state === 'walk' ? 0.07 : 0;
    const hipY = -h * 0.52 + crouch - bob * 0.4;
    const shoulderY = -h * 0.82 + crouch - bob;
    const headY = -h * 0.93 + crouch - bob;
    const headX = lean * h * 0.35;

    const skin = '#e8b48a';
    const pants = dark;
    const torsoW = isKestrel ? 34 : 48;

    // Legs: back leg, then front leg, so the front reads over the back.
    const swing = state === 'walk' ? Math.sin(fighter.walkCycle) * 22 : 0;
    const airBend = fighter.airborne ? 26 : 0;
    if (state === 'kick' || state === 'airKick') {
      limb(-8, hipY, -26, -6, 13, pants);
      limb(6, hipY, 66, -h * 0.42, 14, pants);
      limb(66, -h * 0.42, 92, -h * 0.40, 11, skin);
    } else {
      limb(-6, hipY, -16 - swing * 0.4, -4, 13, pants);
      limb(8, hipY, 20 + swing * 0.5, -4 - airBend * 0.4, 13, pants);
      limb(20 + swing * 0.5, -4 - airBend * 0.4, 30 + swing * 0.6, -2, 11, skin);
    }

    // Torso, leaning with the pose.
    context.save();
    context.translate(0, hipY);
    context.rotate(lean);
    context.fillStyle = main;
    context.beginPath();
    context.roundRect(-torsoW / 2, shoulderY - hipY - 4, torsoW, (shoulderY - hipY) * -1 + 8, 10);
    context.fill();
    context.fillStyle = dark;
    context.fillRect(-torsoW / 2, -8, torsoW, 9);
    context.fillStyle = PALETTE.gold;
    context.fillRect(-4, -8, 8, 9);
    context.restore();

    // Head.
    circle(headX, headY, h * 0.085, skin);
    context.fillStyle = dark;
    context.beginPath();
    context.arc(headX, headY - 3, h * 0.085, Math.PI, Math.PI * 2);
    context.fill();
    if (isKestrel) {
      // Headband with a scarf trailing behind.
      context.fillStyle = PALETTE.kestrelTrim;
      context.fillRect(headX - h * 0.09, headY - h * 0.045, h * 0.18, 7);
      const wave = Math.sin(time * 6 + fighter.id) * 6;
      limb(headX - h * 0.08, headY - h * 0.02, headX - h * 0.24, headY + 6 + wave, 6, PALETTE.kestrel);
    } else {
      // Mohawk and spiked shoulders.
      context.fillStyle = '#a3e635';
      context.beginPath();
      context.moveTo(headX - 8, headY - h * 0.07);
      context.lineTo(headX - 2, headY - h * 0.16);
      context.lineTo(headX + 4, headY - h * 0.07);
      context.lineTo(headX + 10, headY - h * 0.15);
      context.lineTo(headX + 14, headY - h * 0.06);
      context.closePath();
      context.fill();
      context.fillStyle = '#d6d3d1';
      context.beginPath();
      context.moveTo(-torsoW / 2 - 2, shoulderY + 6);
      context.lineTo(-torsoW / 2 - 16, shoulderY - 6);
      context.lineTo(-torsoW / 2 - 2, shoulderY - 2);
      context.closePath();
      context.fill();
    }

    // Arms, posed by the move.
    const shoulderX = 2;
    if (state === 'punch') {
      const reach = Math.min(1, fighter.stateT / 0.08);
      limb(shoulderX, shoulderY, shoulderX + 14, shoulderY + 22, 11, main);
      limb(shoulderX, shoulderY, shoulderX + 34 + reach * 44, shoulderY - 6, 12, skin);
      circle(shoulderX + 34 + reach * 44, shoulderY - 6, 9, skin);
    } else if (state === 'special') {
      const glow = fighter.stateT < 0.2 ? 1 : 0.4;
      limb(shoulderX, shoulderY, shoulderX + 52, shoulderY - 10, 12, skin);
      limb(shoulderX, shoulderY + 4, shoulderX + 48, shoulderY + 14, 12, skin);
      circle(shoulderX + 56, shoulderY - 8, 12 + glow * 6, `rgba(251, 146, 60, ${0.5 + glow * 0.4})`);
    } else if (state === FIGHTER_BLOCK) {
      limb(shoulderX, shoulderY, shoulderX + 26, shoulderY + 2, 12, skin);
      limb(shoulderX, shoulderY + 4, shoulderX + 22, shoulderY - 18, 12, skin);
      circle(shoulderX + 26, shoulderY - 2, 8, trim);
    } else if (state === FIGHTER_WIN) {
      const raise = Math.sin(time * 4) * 4;
      limb(shoulderX, shoulderY, shoulderX + 10, shoulderY - 52 + raise, 12, skin);
      limb(shoulderX, shoulderY, shoulderX + 26, shoulderY + 18, 11, main);
    } else if (state === FIGHTER_HIT) {
      limb(shoulderX, shoulderY, shoulderX - 18, shoulderY - 26, 11, skin);
      limb(shoulderX, shoulderY, shoulderX - 12, shoulderY + 20, 11, main);
    } else {
      // Guard: front fist up by the chin, rear fist at the chest.
      const guardBob = Math.sin(time * 3 + fighter.id * 2) * 2;
      limb(shoulderX, shoulderY, shoulderX + 20, shoulderY - 14 + guardBob, 11, skin);
      limb(shoulderX, shoulderY + 2, shoulderX + 12, shoulderY + 20, 11, main);
    }

    context.restore();
  }

  function drawFireball(ball, time) {
    const flicker = Math.sin(time * 40 + ball.x) * 3;
    context.fillStyle = 'rgba(251, 146, 60, 0.35)';
    context.beginPath();
    context.arc(ball.x, ball.y, 34 + flicker, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.fireball;
    context.beginPath();
    context.arc(ball.x, ball.y, 20, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.fireballCore;
    context.beginPath();
    context.arc(ball.x, ball.y, 10 + flicker * 0.4, 0, Math.PI * 2);
    context.fill();
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      if (!particle.active) continue;
      const alpha = Math.max(0, particle.life / particle.maxLife);
      if (particle.kind === 0) {
        context.strokeStyle = `rgba(253, 224, 71, ${alpha})`;
        context.lineWidth = 3;
        const s = particle.size;
        context.beginPath();
        context.moveTo(particle.x - s, particle.y);
        context.lineTo(particle.x + s, particle.y);
        context.moveTo(particle.x, particle.y - s);
        context.lineTo(particle.x, particle.y + s);
        context.stroke();
        context.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        context.beginPath();
        context.arc(particle.x, particle.y, s * 0.35, 0, Math.PI * 2);
        context.fill();
      } else if (particle.kind === 1) {
        context.fillStyle = `rgba(203, 191, 203, ${alpha * 0.7})`;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillStyle = `rgba(251, 146, 60, ${alpha})`;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size * 0.7, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawHealthBar(fighter, index, label, pips) {
    const barW = 470;
    const barH = 26;
    const y = 22;
    const x = index === 0 ? 24 : FIELD.width - 24 - barW;
    const health = fighter.health;
    if (ghost[index] < health) ghost[index] = health;
    else ghost[index] = Math.max(health, ghost[index] - 0.25);
    context.fillStyle = '#0f0a12';
    context.fillRect(x - 3, y - 3, barW + 6, barH + 6);
    context.fillStyle = '#3f2d4d';
    context.fillRect(x, y, barW, barH);
    const ghostW = (ghost[index] / HEALTH.max) * barW;
    const healthW = (health / HEALTH.max) * barW;
    context.fillStyle = PALETTE.healthGhost;
    if (index === 0) context.fillRect(x, y, ghostW, barH);
    else context.fillRect(x + barW - ghostW, y, ghostW, barH);
    context.fillStyle = health <= 25 ? PALETTE.healthLow : PALETTE.health;
    if (index === 0) context.fillRect(x, y, healthW, barH);
    else context.fillRect(x + barW - healthW, y, healthW, barH);
    text(label, index === 0 ? x : x + barW, y + barH + 22, 22, PALETTE.text, index === 0 ? 'left' : 'right', 'bold');
    for (let pip = 0; pip < MATCH.roundsToWin; pip += 1) {
      const px = index === 0 ? x + 8 + pip * 22 : x + barW - 8 - pip * 22;
      context.fillStyle = pip < pips ? PALETTE.gold : '#3f2d4d';
      context.beginPath();
      context.arc(px, y + barH + 52, 7, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawMeter(fighter, index) {
    const barW = 300;
    const barH = 12;
    const y = FIELD.height - 58;
    const x = index === 0 ? 24 : FIELD.width - 24 - barW;
    const full = fighter.meter >= 50;
    context.fillStyle = '#0f0a12';
    context.fillRect(x - 2, y - 2, barW + 4, barH + 4);
    context.fillStyle = '#3f2d4d';
    context.fillRect(x, y, barW, barH);
    context.fillStyle = full ? PALETTE.meter : '#a16207';
    context.fillRect(x, y, (fighter.meter / METER.max) * barW, barH);
    text(full ? 'EMBER READY — press H / L' : 'EMBER', index === 0 ? x : x + barW, y - 8, 15, full ? PALETTE.meter : PALETTE.muted, index === 0 ? 'left' : 'right', 'bold');
  }

  function drawHud(state) {
    drawHealthBar(state.fighters[0], 0, 'KESTREL  ·  P1', state.fighters[0].roundsWon);
    drawHealthBar(state.fighters[1], 1, 'BRAMBLE  ·  P2', state.fighters[1].roundsWon);
    circle(FIELD.width / 2, 40, 30, '#0f0a12');
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(FIELD.width / 2, 40, 30, 0, Math.PI * 2);
    context.stroke();
    context.textBaseline = 'middle';
    text(timerLabel(Math.ceil(state.timer)), FIELD.width / 2, 41, 28, state.timer <= 10 ? PALETTE.healthLow : PALETTE.text, 'center', 'bold');
    text(`ROUND ${state.round}`, FIELD.width / 2, 84, 16, PALETTE.muted, 'center', 'bold');
    context.textBaseline = 'alphabetic';
    drawMeter(state.fighters[0], 0);
    drawMeter(state.fighters[1], 1);
  }

  function banner(mainText, subText, progress) {
    const scale = Math.min(1, progress * 3);
    const alpha = Math.min(1, progress * 4);
    context.save();
    context.globalAlpha = alpha;
    context.translate(FIELD.width / 2, 250);
    context.scale(scale, scale);
    context.textBaseline = 'middle';
    text(mainText, 0, -14, 88, PALETTE.text, 'center', '900');
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 2;
    context.strokeText(mainText, 0, -14);
    if (subText) text(subText, 0, 62, 28, PALETTE.text, 'center', 'bold');
    context.restore();
    context.textBaseline = 'alphabetic';
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.text, 'center', '900');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 118 + index * 32, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 26, 22, PALETTE.gold, 'center', 'bold');
  }

  /** Paint one frame: the stage, the fighters, the effects, then the HUD or a panel. */
  function draw(state, screen, record) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? Math.sin(state.time * 91) * state.shake : 0;
    const shakeY = state.shake > 0 ? Math.cos(state.time * 113) * state.shake * 0.6 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawStage(state.time);
    for (const fighter of state.fighters) drawFighter(fighter, state.time);
    for (const ball of state.fireballs) if (ball.active) drawFireball(ball, state.time);
    drawParticles(state);

    if (screen === SCREEN_TITLE) {
      context.fillStyle = 'rgba(15, 10, 18, 0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.textBaseline = 'middle';
      text('EMBER CLASH', FIELD.width / 2, 118, 96, PALETTE.text, 'center', '900');
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 2;
      context.strokeText('EMBER CLASH', FIELD.width / 2, 118);
      text('Two fighters. One keyboard. Best of three rounds.', FIELD.width / 2, 182, 26, PALETTE.gold, 'center', 'bold');
      context.textBaseline = 'alphabetic';
      drawPanel('HOW TO PLAY', [
        'P1 Kestrel — A / D move · W jump · S block · F punch · G kick · H ember fireball',
        'P2 Bramble — ← / → move · ↑ jump · ↓ block · J punch · K kick · L ember fireball',
        'Block to shrug off a hit for 1 chip damage. Land hits to fill your ember meter.',
        'First to 2 rounds wins the match. P pauses, M mutes.',
      ], 'Press Space or click to start');
      if (record) text(recordLabel(record), FIELD.width / 2, FIELD.height - 26, 18, PALETTE.muted, 'center');
      return;
    }

    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The embers wait for you.'], 'Press P to resume');
    } else if (state.phase === PHASE_INTRO && screen === SCREEN_PLAY) {
      banner(`ROUND ${state.round}`, state.round === 1 ? 'Kestrel vs Bramble' : '', state.phaseT / MATCH.introSeconds);
    } else if (state.phase === PHASE_KO) {
      banner(state.winner === 0 ? 'K.O.!' : state.winner === 1 ? 'K.O.!' : 'TIME UP', state.winner >= 0 ? `${state.fighters[state.winner].name} takes the round` : 'Draw — the round is replayed', Math.min(1, state.phaseT));
    } else if (state.phase === PHASE_BANNER) {
      const leader = state.fighters[0].roundsWon > state.fighters[1].roundsWon ? 0 : 1;
      banner(
        state.fighters[0].roundsWon >= MATCH.roundsToWin || state.fighters[1].roundsWon >= MATCH.roundsToWin
          ? `${state.fighters[leader].name} WINS`
          : `${state.fighters[state.winner].name} TAKES ROUND ${state.round}`,
        state.phase === PHASE_BANNER && state.fighters[leader].roundsWon < MATCH.roundsToWin ? 'Next round starts soon' : '',
        Math.min(1, state.phaseT),
      );
    } else if (state.phase === PHASE_MATCH) {
      const winner = state.fighters[0].roundsWon >= MATCH.roundsToWin ? 0 : 1;
      context.fillStyle = 'rgba(15, 10, 18, 0.6)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawPanel(`${state.fighters[winner].name} WINS THE MATCH`, [
        `${state.fighters[0].roundsWon} — ${state.fighters[1].roundsWon} across ${state.round} round${state.round > 1 ? 's' : ''}.`,
        'Rematch with the same fighters, or change who holds the keyboard.',
      ], 'Press Space or click for a rematch');
    }
    if (screen === SCREEN_PLAY && state.phase === PHASE_FIGHT) {
      text('P1: A D move · W jump · S block · F punch · G kick · H ember', 24, FIELD.height - 22, 15, PALETTE.muted, 'left');
      text('P2: ← → move · ↑ jump · ↓ block · J punch · K kick · L ember', FIELD.width - 24, FIELD.height - 22, 15, PALETTE.muted, 'right');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
