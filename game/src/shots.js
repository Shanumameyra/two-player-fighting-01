// The screenshot scenes behind ?shot=start|play|special|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot for
// both fighters (walk into range, strike, block sometimes, jump rarely), so the frame is what
// a short match really looks like and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { createScriptedPad } from './input.js';
import { FIGHTER_KO } from './fighter.js';
import { PHASE_FIGHT, PHASE_MATCH } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 1.0;
const END_LIMIT_SECONDS = 90;

/** How far apart the fighters stand before a strike is worth throwing, in pixels. */
const STRIKE_RANGE = 190;
/** How often the autopilot throws a kick instead of a punch. */
const KICK_CHANCE = 0.35;
/** How often the autopilot blocks while the opponent is mid-attack. */
const BLOCK_CHANCE = 0.3;

/**
 * One autopilot decision for a fighter: walk toward the opponent, strike in range, block
 * against an incoming attack, or jump over a fireball. `random` is the world's seeded RNG.
 */
export function autopilot(fighter, opponent, random) {
  const pad = { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
  const distance = Math.abs(opponent.x - fighter.x);
  const toward = opponent.x > fighter.x ? 'right' : 'left';
  const opponentAttacking = opponent.state === 'punch' || opponent.state === 'kick' || opponent.state === 'special';
  if (fighter.state === 'hit' || fighter.state === 'block') {
    if (fighter.state === 'block' && random() < 0.2) pad.block = true;
    return pad;
  }
  if (opponentAttacking && distance < STRIKE_RANGE + 60 && random() < BLOCK_CHANCE) {
    pad.block = true;
    return pad;
  }
  if (fighter.meter >= 50 && distance > 320 && random() < 0.4) {
    pad.special = true;
    return pad;
  }
  if (distance > STRIKE_RANGE) {
    pad[toward] = true;
    if (random() < 0.02) pad.jump = true;
    return pad;
  }
  // In range the pilot mixes strikes with guards, steps back and waits, so a staged
  // exchange reads as a fight, not a stunlock.
  const roll = random();
  if (roll < 0.5) {
    if (random() < KICK_CHANCE) pad.kick = true;
    else pad.punch = true;
  } else if (roll < 0.65) {
    pad.block = true;
  } else if (roll < 0.8) {
    pad[toward === 'right' ? 'left' : 'right'] = true;
  }
  return pad;
}

/** A passive autopilot: walks forward and never attacks, so the end scene finds its knockout. */
export function passiveAutopilot(fighter, opponent) {
  const pad = { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
  pad[opponent.x > fighter.x ? 'right' : 'left'] = true;
  return pad;
}

function stepWorld(world, seconds, drive) {
  const pads = [createScriptedPad(), createScriptedPad()];
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const decisions = drive(world.state);
    pads[0].set(decisions[0]);
    pads[1].set(decisions[1]);
    world.step(STEP, [pads[0].pad, pads[1].pad], false);
    pads[0].clear();
    pads[1].clear();
  }
}

/**
 * Set `world` to the named scene (start, play, special or end; any other name is start) and
 * return the screen to draw over it and the match record to show.
 */
export function stageShot(name, world, random) {
  world.resetMatch();
  if (name !== 'play' && name !== 'special' && name !== 'end') {
    stepWorld(world, START_SECONDS, () => [{}, {}]);
    // The fighters flank the title panel instead of hiding behind it.
    world.state.fighters[0].x = 210;
    world.state.fighters[1].x = 1070;
    return { screen: SCREEN_TITLE, record: '' };
  }
  if (name === 'special') {
    // Warm up with a short exchange, then stage it: P1 fires the ember fireball from
    // range while P2 holds a block, frozen with the fireball mid-screen.
    stepWorld(world, 2, (state) => [
      autopilot(state.fighters[0], state.fighters[1], random),
      autopilot(state.fighters[1], state.fighters[0], random),
    ]);
    const staged = world.state.fighters;
    staged[0].x = 380;
    staged[1].x = 980;
    staged[0].meter = 100;
    staged[1].meter = 40;
    staged[0].health = Math.max(staged[0].health, 72);
    staged[1].health = Math.max(staged[1].health, 72);
    // Clear whatever the warm-up left them doing, so the fireball starts clean.
    for (const fighter of staged) {
      fighter.state = 'idle';
      fighter.stateT = 0;
      fighter.hitstun = 0;
      fighter.blockstun = 0;
      fighter.airborne = false;
      fighter.vy = 0;
      fighter.y = FIELD.groundY;
    }
    staged[1].state = 'block';
    const firePads = [createScriptedPad(), createScriptedPad()];
    firePads[0].set({ special: true });
    firePads[1].set({ block: true });
    world.step(STEP, [firePads[0].pad, firePads[1].pad], false);
    stepWorld(world, 0.55, () => [
      {},
      { left: false, right: false, jump: false, block: true, punch: false, kick: false, special: false },
    ]);
    return { screen: SCREEN_PLAY, record: '' };
  }
  if (name === 'end') {
    // P2 never fights back and starts the round hurt, so the match ends in a knockout.
    world.state.fighters[1].health = 24;
    const pads = [createScriptedPad(), createScriptedPad()];
    const limit = Math.floor(END_LIMIT_SECONDS / STEP);
    for (let index = 0; index < limit; index += 1) {
      const state = world.state;
      pads[0].set(autopilot(state.fighters[0], state.fighters[1], random));
      pads[1].set(passiveAutopilot(state.fighters[1], state.fighters[0]));
      world.step(STEP, [pads[0].pad, pads[1].pad], false);
      pads[0].clear();
      pads[1].clear();
      if (state.fighters[1].state === FIGHTER_KO && state.phase !== PHASE_FIGHT) break;
    }
    // Let the knockout banner play for a beat so the frame shows the winner standing.
    stepWorld(world, 0.8, () => [{}, {}]);
    return { screen: SCREEN_PLAY, record: '' };
  }
  // Play: a real exchange, frozen a few frames after a hit lands so the spark shows.
  // Try shorter exchanges until both fighters are still standing with real damage taken.
  let stagedPlay = false;
  for (const seconds of [9, 6, 4, 2.5]) {
    world.resetMatch();
    stepWorld(world, seconds, (state) => [
      autopilot(state.fighters[0], state.fighters[1], random),
      autopilot(state.fighters[1], state.fighters[0], random),
    ]);
    const state = world.state;
    const damage = (100 - state.fighters[0].health) + (100 - state.fighters[1].health);
    if (state.phase === PHASE_FIGHT && damage >= 8 && damage <= 60) {
      stagedPlay = true;
      break;
    }
  }
  if (!stagedPlay) {
    world.resetMatch();
    stepWorld(world, 5, (state) => [
      autopilot(state.fighters[0], state.fighters[1], random),
      autopilot(state.fighters[1], state.fighters[0], random),
    ]);
  }
  const pads = [createScriptedPad(), createScriptedPad()];
  for (let index = 0; index < Math.floor(3 / STEP); index += 1) {
    const state = world.state;
    pads[0].set(autopilot(state.fighters[0], state.fighters[1], random));
    pads[1].set(autopilot(state.fighters[1], state.fighters[0], random));
    const before = state.fighters[0].health + state.fighters[1].health;
    world.step(STEP, [pads[0].pad, pads[1].pad], false);
    pads[0].clear();
    pads[1].clear();
    const after = state.fighters[0].health + state.fighters[1].health;
    if (after < before) {
      stepWorld(world, 0.05, () => [{}, {}]);
      break;
    }
    if (state.phase === PHASE_MATCH) break;
  }
  return { screen: SCREEN_PLAY, record: '' };
}
