// The match: two fighters, the round timer, the fireballs and the sparks. No drawing and no
// browser in it. step() advances one fixed step from the two pads and returns what happened
// as bit flags, so the caller can play sounds without the world knowing about screens.

import { FIELD, FIREBALL, MATCH, METER, MOVES, PARTICLES } from './config.js';
import { createFighter, EVENT_ATTACK_START, EVENT_FIREBALL, FIGHTER_HIT, FIGHTER_KO, FIGHTER_WIN } from './fighter.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_KO = 'ko';
export const PHASE_BANNER = 'banner';
export const PHASE_MATCH = 'match';

export const EVENT_HIT = 1;
export const EVENT_BLOCKED = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_MATCH = 16;
export const EVENT_TIMER = 32;

const SPAWN_LEFT = 380;
const SPAWN_RIGHT = FIELD.width - 380;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const fighters = [
    createFighter(0, 'KESTREL', 'kestrel', SPAWN_LEFT, 1),
    createFighter(1, 'BRAMBLE', 'bramble', SPAWN_RIGHT, -1),
  ];
  const fireballs = [];
  for (let index = 0; index < 4; index += 1) {
    fireballs.push({ active: false, x: 0, y: 0, vx: 0, owner: 0, life: 0 });
  }
  const particles = [];
  for (let index = 0; index < PARTICLES.pool; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4, kind: 0 });
  }
  const state = {
    fighters: fighters.map((entry) => entry.fighter),
    fireballs,
    particles,
    phase: PHASE_INTRO,
    phaseT: 0,
    round: 1,
    timer: MATCH.roundSeconds,
    hitstop: 0,
    shake: 0,
    time: 0,
    winner: -1,
    lastHitAt: -1,
  };

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) {
      if (!particles[index].active) return particles[index];
    }
    return null;
  }

  function burst(x, y, count, kind, speed) {
    for (let index = 0; index < count; index += 1) {
      const particle = freeParticle();
      if (particle === null) return;
      const angle = random() * Math.PI * 2;
      const power = speed * (0.4 + random() * 0.8);
      particle.active = true;
      particle.x = x;
      particle.y = y;
      particle.vx = Math.cos(angle) * power;
      particle.vy = Math.sin(angle) * power - speed * 0.3;
      particle.maxLife = PARTICLES.sparkLife * (0.6 + random() * 0.7);
      particle.life = particle.maxLife;
      particle.size = 3 + random() * 5;
      particle.kind = kind;
    }
  }

  function dust(x, y) {
    burst(x, y, PARTICLES.dustCount, 1, 90);
  }

  function freeFireball() {
    for (let index = 0; index < fireballs.length; index += 1) {
      if (!fireballs[index].active) return fireballs[index];
    }
    return null;
  }

  function launchFireball(owner) {
    const ball = freeFireball();
    if (ball === null) return;
    const fighter = state.fighters[owner];
    ball.active = true;
    ball.owner = owner;
    ball.x = fighter.x + fighter.facing * (fighter.width / 2 + FIREBALL.width / 2);
    ball.y = fighter.y - fighter.height * 0.62;
    ball.vx = fighter.facing * FIREBALL.speed;
    ball.life = FIREBALL.life;
  }

  function bodyBox(fighter) {
    return { x: fighter.x - fighter.width / 2, y: fighter.y - fighter.height, width: fighter.width, height: fighter.height };
  }

  /** Resolve one strike against its target; returns EVENT_HIT or EVENT_BLOCKED. */
  function resolveStrike(attackerIndex, targetIndex, box) {
    const attacker = fighters[attackerIndex];
    const victim = fighters[targetIndex];
    const target = state.fighters[targetIndex];
    const fromLeft = box.x + box.width / 2 < target.x;
    const result = victim.takeHit({ damage: box.damage, hitstun: box.hitstun, pushback: box.pushback }, fromLeft);
    attacker.fighter.meter = Math.min(METER.max, attacker.fighter.meter + (result.blocked ? 2 : METER.onHitDealt));
    if (!result.blocked) {
      victim.fighter.meter = Math.min(METER.max, victim.fighter.meter + METER.onHitTaken);
      state.hitstop = Math.max(state.hitstop, box.hitstop);
      state.shake = Math.max(state.shake, box.kind === 'kick' ? 7 : 4);
      burst(box.x + (fromLeft ? box.width : 0), box.y + box.height / 2, PARTICLES.sparkCount, 0, 320);
      state.lastHitAt = state.time;
    } else {
      state.shake = Math.max(state.shake, 2);
      burst(box.x + (fromLeft ? box.width : 0), box.y + box.height / 2, 6, 2, 200);
    }
    attacker.fighter.attackHit = true;
    if (result.ko) return EVENT_HIT | EVENT_KO;
    return result.blocked ? EVENT_BLOCKED : EVENT_HIT;
  }

  function startRound() {
    fighters[0].resetRound(SPAWN_LEFT, 1);
    fighters[1].resetRound(SPAWN_RIGHT, -1);
    for (const ball of fireballs) ball.active = false;
    for (const particle of particles) particle.active = false;
    state.timer = MATCH.roundSeconds;
    state.phase = PHASE_INTRO;
    state.phaseT = 0;
    state.hitstop = 0;
    state.shake = 0;
    state.winner = -1;
  }

  function resetMatch() {
    state.round = 1;
    state.fighters[0].roundsWon = 0;
    state.fighters[1].roundsWon = 0;
    startRound();
  }

  function endRound(winnerId) {
    state.winner = winnerId;
    if (winnerId >= 0) {
      state.fighters[winnerId].roundsWon += 1;
      fighters[winnerId].setState(FIGHTER_WIN);
    }
    state.phase = PHASE_KO;
    state.phaseT = 0;
    return EVENT_KO;
  }

  function stepParticles(dt) {
    for (let index = 0; index < particles.length; index += 1) {
      const particle = particles[index];
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 500 * dt;
    }
  }

  /**
   * One fixed step. `pads` holds the two fighters' inputs. With `frozen` set (the title
   * screen's backdrop) the fighters idle and nothing scores.
   */
  function step(dt, pads, frozen) {
    let events = 0;
    state.time += dt;

    if (state.hitstop > 0) {
      state.hitstop -= dt;
      stepParticles(dt);
      return events;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);

    if (state.phase === PHASE_KO || state.phase === PHASE_BANNER) {
      state.phaseT += dt;
      const limit = state.phase === PHASE_KO ? MATCH.koSeconds : MATCH.bannerSeconds;
      if (state.phaseT >= limit) {
        if (state.phase === PHASE_KO) {
          state.phase = PHASE_BANNER;
          state.phaseT = 0;
          if (state.fighters[0].roundsWon >= MATCH.roundsToWin || state.fighters[1].roundsWon >= MATCH.roundsToWin) {
            state.phase = PHASE_MATCH;
            events |= EVENT_MATCH;
          }
        } else {
          state.round += 1;
          startRound();
          events |= EVENT_ROUND;
        }
      }
      // The loser stays down and the winner celebrates while the banner shows.
      for (let index = 0; index < 2; index += 1) fighters[index].step(dt, pads[index], state.fighters[1 - index].x, true);
      stepParticles(dt);
      return events;
    }

    if (state.phase === PHASE_MATCH) {
      stepParticles(dt);
      return events;
    }

    if (state.phase === PHASE_INTRO) {
      state.phaseT += dt;
      for (let index = 0; index < 2; index += 1) fighters[index].step(dt, pads[index], state.fighters[1 - index].x, true);
      if (state.phaseT >= MATCH.introSeconds) {
        state.phase = PHASE_FIGHT;
        state.phaseT = 0;
      }
      stepParticles(dt);
      return events;
    }

    // PHASE_FIGHT: the timer runs and the fighters move. While frozen (the title screen's
    // backdrop) the fighters idle and the timer holds: nothing scores behind the title.
    if (frozen) {
      for (let index = 0; index < 2; index += 1) fighters[index].step(dt, pads[index], state.fighters[1 - index].x, true);
      stepParticles(dt);
      return events;
    }
    state.timer -= dt;
    if (state.timer <= 0) {
      state.timer = 0;
      const health0 = state.fighters[0].health;
      const health1 = state.fighters[1].health;
      events |= EVENT_TIMER;
      if (health0 === health1) {
        startRound();
        return events | EVENT_ROUND;
      }
      const winner = health0 > health1 ? 0 : 1;
      fighters[1 - winner].setState(FIGHTER_KO);
      return events | endRound(winner);
    }

    for (let index = 0; index < 2; index += 1) {
      const gained = fighters[index].step(dt, pads[index], state.fighters[1 - index].x, false);
      if (gained & EVENT_FIREBALL) launchFireball(index);
    }

    // Bodies cannot pass through each other: push them apart.
    const a = state.fighters[0];
    const b = state.fighters[1];
    const minGap = (a.width + b.width) / 2;
    const gap = b.x - a.x;
    if (Math.abs(gap) < minGap && !a.airborne && !b.airborne) {
      const push = (minGap - Math.abs(gap)) / 2;
      const sign = gap >= 0 ? 1 : -1;
      a.x -= sign * push;
      b.x += sign * push;
    }

    // Strikes: the first fighter whose limb is out and touches the other body lands it.
    for (let index = 0; index < 2; index += 1) {
      const attacker = fighters[index];
      const box = attacker.strikeBox();
      if (box === null) continue;
      const target = state.fighters[1 - index];
      if (target.state === FIGHTER_KO) continue;
      if (!overlaps(box, bodyBox(target))) continue;
      const result = resolveStrike(index, 1 - index, box);
      events |= result;
      if (result & EVENT_KO) {
        fighters[1 - index].setState(FIGHTER_KO);
        return events | endRound(index);
      }
    }

    // Fireballs travel, trail sparks, and burst on a body or the stage edge.
    for (let index = 0; index < fireballs.length; index += 1) {
      const ball = fireballs[index];
      if (!ball.active) continue;
      ball.life -= dt;
      ball.x += ball.vx * dt;
      if (Math.floor(state.time * 60) % 2 === 0) {
        const ember = freeParticle();
        if (ember !== null) {
          ember.active = true;
          ember.x = ball.x;
          ember.y = ball.y + (random() - 0.5) * 20;
          ember.vx = -ball.vx * 0.1;
          ember.vy = (random() - 0.5) * 40;
          ember.maxLife = 0.25;
          ember.life = 0.25;
          ember.size = 3 + random() * 3;
          ember.kind = 2;
        }
      }
      const box = { x: ball.x - FIREBALL.width / 2, y: ball.y - FIREBALL.height / 2, width: FIREBALL.width, height: FIREBALL.height };
      let spent = ball.life <= 0 || ball.x < 0 || ball.x > FIELD.width;
      if (!spent) {
        for (let target = 0; target < 2; target += 1) {
          if (target === ball.owner) continue;
          const victim = state.fighters[target];
          if (victim.state === FIGHTER_KO) continue;
          if (overlaps(box, bodyBox(victim))) {
            const result = resolveStrike(ball.owner, target, {
              x: box.x,
              y: box.y,
              width: box.width,
              height: box.height,
              damage: MOVES.special.damage,
              hitstun: MOVES.special.hitstun,
              pushback: MOVES.special.pushback,
              hitstop: MOVES.special.hitstop,
              kind: 'special',
            });
            events |= result;
            spent = true;
            if (result & EVENT_KO) {
              fighters[target].setState(FIGHTER_KO);
              return events | endRound(ball.owner);
            }
            break;
          }
        }
      }
      if (spent) {
        ball.active = false;
        burst(ball.x, ball.y, 10, 2, 260);
      }
    }

    stepParticles(dt);
    return events;
  }

  resetMatch();
  return { state, step, resetMatch, startRound, dust, burst };
}
