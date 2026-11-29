// One fighter: a small state machine over its moves. A fighter is idle, walking, jumping,
// attacking (punch, kick, air kick or the ember special), blocking, reeling from a hit, down
// after a knockout, or celebrating a win. step() advances one fixed step from one pad's input
// and the opponent's position, and reports what the fighter did as events the world collects.

import { BODY, BLOCK, FIELD, FIREBALL, METER, MOVES, PHYSICS } from './config.js';

export const FIGHTER_IDLE = 'idle';
export const FIGHTER_WALK = 'walk';
export const FIGHTER_JUMP = 'jump';
export const FIGHTER_PUNCH = 'punch';
export const FIGHTER_KICK = 'kick';
export const FIGHTER_AIR_KICK = 'airKick';
export const FIGHTER_SPECIAL = 'special';
export const FIGHTER_BLOCK = 'block';
export const FIGHTER_HIT = 'hit';
export const FIGHTER_KO = 'ko';
export const FIGHTER_WIN = 'win';

export const EVENT_ATTACK_START = 1;
export const EVENT_FIREBALL = 2;
export const EVENT_LANDED = 4;

const ATTACKS = {
  [FIGHTER_PUNCH]: MOVES.punch,
  [FIGHTER_KICK]: MOVES.kick,
  [FIGHTER_AIR_KICK]: MOVES.airKick,
  [FIGHTER_SPECIAL]: MOVES.special,
};

/** How far the striking limb reaches this frame: 0 outside the active window. */
export function attackReach(fighter) {
  const move = ATTACKS[fighter.state];
  if (!move) return 0;
  const t = fighter.stateT;
  if (t < move.startup || t > move.startup + move.active) return 0;
  return move.reach;
}

/** True while the fighter is in a move's active window and has not hit with it yet. */
export function attackCanHit(fighter) {
  return attackReach(fighter) > 0 && !fighter.attackHit;
}

export function createFighter(id, name, kind, startX, facing) {
  const body = BODY[kind];
  const fighter = {
    id,
    name,
    kind,
    x: startX,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    width: body.width,
    height: body.height,
    health: 100,
    meter: 0,
    roundsWon: 0,
    state: FIGHTER_IDLE,
    stateT: 0,
    attackHit: false,
    airborne: false,
    blockstun: 0,
    hitstun: 0,
    walkCycle: 0,
  };

  function setState(state) {
    fighter.state = state;
    fighter.stateT = 0;
    fighter.attackHit = false;
  }

  function startAttack(state) {
    setState(state);
    return EVENT_ATTACK_START;
  }

  function canAct() {
    return (
      fighter.state === FIGHTER_IDLE ||
      fighter.state === FIGHTER_WALK ||
      fighter.state === FIGHTER_BLOCK ||
      (fighter.state === FIGHTER_JUMP && !fighter.airborne)
    );
  }

  /** Apply a hit: full damage and stun, or chip damage and blockstun while blocking. */
  function takeHit(move, fromLeft) {
    // A held block stays a block through blockstun: the guard holds while the fighter reels.
    const blocked = fighter.state === FIGHTER_BLOCK && !fighter.airborne;
    if (blocked) {
      fighter.health = Math.max(0, fighter.health - BLOCK.chip);
      fighter.blockstun = BLOCK.stun;
      fighter.meter = Math.min(METER.max, fighter.meter + BLOCK.meter);
      fighter.x += (fromLeft ? 1 : -1) * BLOCK.pushback * 0.016;
      return { blocked: true, damage: BLOCK.chip, ko: fighter.health <= 0 };
    }
    fighter.health = Math.max(0, fighter.health - move.damage);
    fighter.hitstun = move.hitstun;
    fighter.x += (fromLeft ? 1 : -1) * move.pushback * 0.016;
    if (fighter.health > 0) setState(FIGHTER_HIT);
    return { blocked: false, damage: move.damage, ko: fighter.health <= 0 };
  }

  function resetRound(startX, facing) {
    fighter.x = startX;
    fighter.y = FIELD.groundY;
    fighter.vx = 0;
    fighter.vy = 0;
    fighter.facing = facing;
    fighter.health = 100;
    fighter.meter = 0;
    fighter.blockstun = 0;
    fighter.hitstun = 0;
    fighter.airborne = false;
    setState(FIGHTER_IDLE);
  }

  /**
   * One fixed step. `pad` is the fighter's input, `opponentX` the other fighter's centre,
   * `frozen` true while the round is not live (intro, banners). Returns event flags.
   */
  function step(dt, pad, opponentX, frozen) {
    let events = 0;
    fighter.stateT += dt;
    fighter.facing = opponentX >= fighter.x ? 1 : -1;

    if (fighter.state === FIGHTER_KO || fighter.state === FIGHTER_WIN) return events;

    if (fighter.blockstun > 0) {
      fighter.blockstun = Math.max(0, fighter.blockstun - dt);
      if (fighter.blockstun === 0 && fighter.state === FIGHTER_BLOCK) setState(FIGHTER_IDLE);
    }
    if (fighter.hitstun > 0) {
      fighter.hitstun = Math.max(0, fighter.hitstun - dt);
      if (fighter.hitstun === 0 && fighter.state === FIGHTER_HIT) setState(FIGHTER_IDLE);
    }

    if (frozen) return events;

    const move = ATTACKS[fighter.state];
    // Gravity runs even mid-attack, so an air kick still falls.
    if (fighter.airborne) {
      fighter.vy += PHYSICS.gravity * dt;
      fighter.y += fighter.vy * dt;
      if (fighter.y >= FIELD.groundY) {
        fighter.y = FIELD.groundY;
        fighter.vy = 0;
        fighter.airborne = false;
        events |= EVENT_LANDED;
        if (fighter.state === FIGHTER_JUMP) setState(FIGHTER_IDLE);
      }
    }
    if (move) {
      // An attack runs its course; the fireball leaves at the end of its startup.
      if (fighter.state === FIGHTER_SPECIAL && !fighter.attackHit && fighter.stateT >= move.startup) {
        fighter.attackHit = true;
        events |= EVENT_FIREBALL;
      }
      if (fighter.stateT >= move.startup + move.active + move.recovery) {
        setState(fighter.airborne ? FIGHTER_JUMP : FIGHTER_IDLE);
      }
      return events;
    }

    const direction = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
    // A reeling or block-stunned fighter cannot act, but still steers in the air.
    if (fighter.airborne) fighter.x += direction * PHYSICS.walkSpeed * 0.55 * dt;
    if (fighter.state === FIGHTER_HIT || fighter.blockstun > 0) return events;

    if (pad.jump && !fighter.airborne && fighter.state !== FIGHTER_JUMP) {
      fighter.airborne = true;
      fighter.vy = -PHYSICS.jumpVelocity;
      setState(FIGHTER_JUMP);
    } else if (pad.special && fighter.meter >= MOVES.special.cost && !fighter.airborne) {
      fighter.meter -= MOVES.special.cost;
      events |= startAttack(FIGHTER_SPECIAL);
    } else if (pad.punch && !fighter.airborne) {
      events |= startAttack(FIGHTER_PUNCH);
    } else if (pad.kick && !fighter.airborne) {
      events |= startAttack(FIGHTER_KICK);
    } else if (pad.kick && fighter.airborne) {
      events |= startAttack(FIGHTER_AIR_KICK);
    } else if (pad.block && !fighter.airborne) {
      if (fighter.state !== FIGHTER_BLOCK) setState(FIGHTER_BLOCK);
    } else if (direction !== 0 && !fighter.airborne) {
      if (fighter.state !== FIGHTER_WALK) setState(FIGHTER_WALK);
      fighter.walkCycle += dt * 10;
      fighter.x += direction * PHYSICS.walkSpeed * dt;
    } else if (!fighter.airborne && fighter.state !== FIGHTER_IDLE) {
      setState(FIGHTER_IDLE);
    }

    fighter.x = Math.min(FIELD.width - fighter.width / 2 - 8, Math.max(8 + fighter.width / 2, fighter.x));
    return events;
  }

  /** The attack's hitbox this frame, or null when no limb is out. */
  function strikeBox() {
    const reach = attackReach(fighter);
    if (reach === 0) return null;
    const move = ATTACKS[fighter.state];
    const front = fighter.x + (fighter.facing * fighter.width) / 2;
    return {
      x: fighter.facing === 1 ? front : front - reach,
      y: fighter.y - fighter.height * 0.82,
      width: reach,
      height: 56,
      damage: move.damage,
      hitstun: move.hitstun,
      pushback: move.pushback,
      hitstop: move.hitstop,
      kind: fighter.state,
    };
  }

  return { fighter, step, takeHit, resetRound, strikeBox, setState, canAct };
}
