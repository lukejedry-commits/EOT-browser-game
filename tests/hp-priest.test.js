import { describe, expect, it } from 'vitest';
import { FIXED_DT_MS } from '../src/core/time.js';
import {
  PRIEST,
  VITALS,
  hitsToKill,
  priestCountFromQuery,
  windupForSwing,
} from '../src/config/damage.js';
import { otherDropsFor, redOrbsForDrop, totalRedOrbs } from '../src/config/economy.js';
import { createPriest, hurtPriest, stepPriest } from '../src/combat/priest.js';
import { createFallState, classifyFall } from '../src/player/fall.js';
import { createVitals } from '../src/player/vitals.js';
import { GAP } from '../src/scenes/level-data.js';
import { loadRapier } from '../src/physics/world.js';
import { createRoute } from '../src/scenes/route.js';

const ctx = {
  input: { isDown: () => false },
  settings: { quality: 'high', inputDevice: 'keyboard' },
  events: [],
};

function windupSamples(count) {
  const priest = createPriest('p', { x: 0, y: 0.9, z: 0 });
  const player = { x: 0, z: 1 };
  const samples = [];
  let measuring = 0;
  for (let i = 0; i < 60 * 40 && samples.length < count; i += 1) {
    const was = priest.state;
    const winding = priest.windingUp;
    stepPriest(priest, FIXED_DT_MS, player);
    if (was === 'windup') {
      measuring += FIXED_DT_MS;
      expect(winding, `swing ${samples.length + 1}`).toBe(true);
    }
    if (was === 'windup' && priest.state !== 'windup') {
      samples.push(measuring);
      measuring = 0;
    }
  }
  return samples;
}

function fallAfter(position, hp, god = false) {
  const fall = createFallState();
  expect(fall.note(position)).not.toBeNull();
  let elapsed = 0;
  let event = null;
  while (elapsed < 1200 && !event) {
    const step = fall.step(FIXED_DT_MS, hp, god);
    elapsed += FIXED_DT_MS;
    if (step.event) event = { ...step, elapsed };
  }
  return event;
}

describe('HP and MP', () => {
  it('clamps damage and healing, and dies at 0 with no regen', () => {
    const vitals = createVitals();
    expect(vitals.hp()).toBe(100);
    expect(vitals.maxHp()).toBe(100);
    expect(vitals.apply(40).hp).toBe(60);
    expect(vitals.apply(-10).applied).toBe(0);
    expect(vitals.hp()).toBe(60);
    expect(vitals.heal(1000)).toBe(40);
    expect(vitals.hp()).toBe(100);
    vitals.step(VITALS.hitIFrameMs);
    expect(vitals.apply(100)).toMatchObject({ hp: 0, died: true });
    expect(vitals.dead()).toBe(true);
    expect(vitals.heal(15)).toBe(0);
    expect(vitals.hp()).toBe(0);

    const living = createVitals();
    living.apply(20);
    const before = living.hp();
    living.step(5000);
    expect(living.hp()).toBe(before);
    expect(living.mp()).toBe(100);
  });

  it('grants brief i-frames after a hit and adds Tempered Flesh to the max', () => {
    const vitals = createVitals();
    expect(vitals.apply(12).hp).toBe(88);
    expect(vitals.apply(12).ignored).toBe(true);
    expect(vitals.hp()).toBe(88);
    vitals.step(VITALS.hitIFrameMs);
    expect(vitals.iFrame()).toBe(false);
    expect(vitals.apply(12).hp).toBe(76);

    vitals.setMaxHp(125, { grant: 25 });
    expect(vitals.maxHp()).toBe(125);
    expect(vitals.hp()).toBe(101);
    vitals.heal(100);
    expect(vitals.hp()).toBe(125);

    const god = createVitals({ god: true });
    expect(god.apply(90)).toMatchObject({ hp: 100, applied: 0, died: false });
    expect(god.apply(50, { source: 'fall' }).died).toBe(false);
  });
});

describe('fall penalty', () => {
  it('uses the colonnade kill line and kills a gap fall at 10 HP or less', () => {
    expect(GAP.killY).toBe(-2.5);
    expect(classifyFall({ x: 0, y: -2.5, z: 34 })).toBe('none');
    expect(classifyFall({ x: 0, y: -2.6, z: 34 })).toBe('gap');
    expect(classifyFall({ x: 6, y: -3, z: 34 })).toBe('arena');
    expect(classifyFall({ x: 0, y: -4, z: 52 })).toBe('arena');

    const lived = fallAfter({ x: 0, y: -3, z: 34 }, 100);
    expect(lived.event).toBe('gap');
    expect(lived.damage).toBe(10);
    expect(lived.elapsed).toBeGreaterThanOrEqual(500);
    expect(lived.elapsed).toBeLessThan(500 + FIXED_DT_MS);

    const barely = fallAfter({ x: 0, y: -3, z: 34 }, 11);
    expect(barely.event).toBe('gap');
    expect(barely.damage).toBe(10);

    const fatal = fallAfter({ x: 0, y: -3, z: 34 }, 10);
    expect(fatal.event).toBe('death');
    expect(fatal.damage).toBe(10);

    const god = fallAfter({ x: 0, y: -3, z: 34 }, 10, true);
    expect(god.event).toBe('gap');
    expect(god.damage).toBe(0);

    const arena = fallAfter({ x: 0, y: -3, z: 52 }, 100);
    expect(arena.event).toBe('death');
    expect(arena.damage).toBe(0);

    const arenaGod = fallAfter({ x: 12, y: -3, z: 52 }, 100, true);
    expect(arenaGod.event).toBe('death');
  });
});

describe('Drowned Priest', () => {
  it('winds up for 0.5 s and delays every third swing by 0.25 s', () => {
    expect(windupForSwing(1)).toBe(500);
    expect(windupForSwing(2)).toBe(500);
    expect(windupForSwing(3)).toBe(750);
    expect(windupForSwing(6)).toBe(750);
    expect(PRIEST.windupMs).toBe(500);
    expect(PRIEST.delayExtraMs).toBe(250);

    const samples = windupSamples(3);
    expect(samples).toHaveLength(3);
    for (const [index, sample] of samples.entries()) {
      const expected = windupForSwing(index + 1);
      expect(sample).toBeGreaterThanOrEqual(expected);
      expect(sample).toBeLessThan(expected + FIXED_DT_MS);
    }
    expect(samples[2] - samples[0]).toBeGreaterThanOrEqual(250 - FIXED_DT_MS);
    expect(samples[2] - samples[0]).toBeLessThan(250 + FIXED_DT_MS);
  });

  it('dies at 40 HP and drops 25 souls plus health and MP', () => {
    expect(PRIEST.maxHp).toBe(40);
    expect(PRIEST.swingDamage).toBe(12);
    expect(hitsToKill(8)).toBe(5);
    expect(hitsToKill(12)).toBe(4);
    expect(hitsToKill(22)).toBe(2);

    const priest = createPriest('p', { x: 0, y: 0.9, z: 0 });
    for (let i = 0; i < 4; i += 1) {
      expect(hurtPriest(priest, 8).killed).toBe(false);
    }
    expect(priest.hp).toBe(8);
    expect(hurtPriest(priest, 8)).toMatchObject({ killed: true, hp: 0 });
    expect(priest.alive).toBe(false);
    expect(hurtPriest(priest, 8).ignored).toBe(true);

    const heavy = createPriest('h', { x: 0, y: 0.9, z: 0 });
    expect(hurtPriest(heavy, 22).killed).toBe(false);
    expect(hurtPriest(heavy, 22).killed).toBe(true);

    let drop = null;
    for (let i = 0; i < 90 && !drop; i += 1) {
      drop = stepPriest(priest, FIXED_DT_MS, { x: 2, z: 0 }).find((event) => event.type === 'drop') ?? null;
    }
    expect(drop?.kind).toBe('priest');
    expect(redOrbsForDrop('priest')).toBe(25);
    expect(otherDropsFor('priest')).toEqual({ health: 1, mp: 1, red: 25 });
    expect(otherDropsFor('priest-respawn')).toEqual({ health: 1, mp: 1, red: 0 });
    expect(totalRedOrbs()).toBe(1200);
    expect(priestCountFromQuery(null)).toBe(3);
    expect(priestCountFromQuery('0')).toBe(0);
    expect(priestCountFromQuery('5')).toBe(5);
    expect(priestCountFromQuery('nope')).toBe(3);
  });
});

describe('arena wiring', () => {
  it('keeps ?enemies dummies and reports a winding-up priest', async () => {
    const R = await loadRapier();
    const route = createRoute(R, { enemyCount: 2, priestCount: 1 });
    const ids = route.attackers().map((enemy) => enemy.id);
    expect(ids).toEqual(['dummy-0', 'dummy-1', 'priest-0']);
    route.place({ x: -8, y: 1.05, z: 56 });
    let wind = false;
    for (let i = 0; i < 80 && !wind; i += 1) {
      route.step(FIXED_DT_MS, ctx);
      wind = route.attackers().some((enemy) => enemy.id === 'priest-0' && enemy.windingUp);
    }
    expect(wind).toBe(true);
    let instanced = 0;
    let draws = 0;
    route.scene.traverse((obj) => {
      if (obj.isInstancedMesh) instanced += 1;
      if (obj.isMesh || obj.isPoints || obj.isLineSegments) draws += 1;
    });
    expect(instanced).toBe(6);
    expect(draws).toBeLessThanOrEqual(70);
    route.dispose();
  }, 20000);
});
