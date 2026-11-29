import { describe, expect, it } from 'vitest';
import { HINTS, createHintDirector, hintText } from '../src/config/hints.js';
import { DROP_VALUES, MAIN_URNS, OPTIONAL_URNS } from '../src/config/economy.js';
import { MOVEMENT } from '../src/config/movement.js';
import { PRIEST_BODY } from '../src/combat/priest.js';
import { FIXED_DT_MS } from '../src/core/time.js';
import { loadRapier } from '../src/physics/world.js';
import {
  ARENA_BLOCKS,
  CRANK_AT,
  HINT_ZONES,
} from '../src/scenes/level-data.js';
import { TIDE_GATE, idolWindowS, standClearS } from '../src/puzzle/mechanisms.js';
import { createRoute } from '../src/scenes/route.js';

const quiet = {
  input: { isDown: () => false },
  settings: { quality: 'high', inputDevice: 'keyboard' },
  events: [],
};

const ROOMS = [
  { id: 'cell', priest: { x: -3.3, y: 0.9, z: 4 }, player: { x: -1.7, y: 1.05, z: 4 } },
  { id: 'corridor', priest: { x: -2.25, y: 0.9, z: 16 }, player: { x: -0.9, y: 1.05, z: 16 } },
  { id: 'crawl-beam', priest: { x: 0, y: 0.9, z: 17.45 }, player: { x: 0, y: 1.05, z: 16.1 } },
  { id: 'arena-block', priest: { x: -6, y: 0.9, z: 49.45 }, player: { x: -6, y: 1.05, z: 47.7 } },
  { id: 'gate-rubble', priest: { x: -5, y: 0.9, z: 74.25 }, player: { x: -5, y: 1.05, z: 72.6 } },
  { id: 'antechamber-pillar', priest: { x: -5, y: 0.9, z: 92.75 }, player: { x: -5, y: 1.05, z: 91.1 } },
  { id: 'coral-wall', priest: { x: -4, y: 0.9, z: 84.95 }, player: { x: -4, y: 1.05, z: 83.3 } },
];

function stepTimes(route, count, ctx = quiet) {
  for (let i = 0; i < count; i += 1) route.step(FIXED_DT_MS, ctx);
}

function overlapsBlock(priest, block) {
  const radius = PRIEST_BODY.radius - 0.02;
  const half = PRIEST_BODY.halfHeight;
  const feet = priest.y - half - PRIEST_BODY.radius;
  const head = priest.y + half + PRIEST_BODY.radius;
  const minY = block.y - block.h / 2;
  const maxY = block.y + block.h / 2;
  if (head < minY || feet > maxY) return false;
  const minX = block.x - block.w / 2;
  const maxX = block.x + block.w / 2;
  const minZ = block.z - block.d / 2;
  const maxZ = block.z + block.d / 2;
  const cx = Math.max(minX, Math.min(priest.x, maxX));
  const cz = Math.max(minZ, Math.min(priest.z, maxZ));
  return Math.hypot(priest.x - cx, priest.z - cz) < radius;
}

describe('tide gate walk-through', () => {
  it('holds, sinks ease-in, and lets a walk from the crank clear with no pop', async () => {
    expect(idolWindowS()).toBeGreaterThan(2.4);
    const windowS = idolWindowS();
    const clearS = standClearS(MOVEMENT.standHeight, TIDE_GATE);
    expect(windowS).toBeGreaterThan(4);
    expect(clearS).toBeGreaterThan(windowS * 0.7);

    const R = await loadRapier();
    const route = createRoute(R, { priestCount: 0, godMode: true });
    route.place({ x: CRANK_AT.x, y: 1.05, z: CRANK_AT.z });
    const holding = {
      input: { isDown: (code) => code === 'KeyF' },
      settings: quiet.settings,
      events: [],
    };
    const raiseSteps = Math.ceil((TIDE_GATE.raiseS + 0.15) * 60);
    stepTimes(route, raiseSteps, holding);
    expect(route.debugFight().gate).toBeGreaterThan(TIDE_GATE.travelM - 0.05);

    const goals = [{ x: 0, z: 78.6 }, { x: 0, z: 84.2 }];
    let goal = 0;
    let crossed = false;
    let lowWhileCrossing = Infinity;
    for (let i = 0; i < 420 && goal < goals.length; i += 1) {
      const pos = route.captureState().player;
      const target = goals[goal];
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.4) {
        goal += 1;
        continue;
      }
      route.step(FIXED_DT_MS, { ...quiet, wish: { x: dx / len, z: dz / len } });
      const next = route.captureState().player;
      const jump = Math.hypot(next.x - pos.x, next.y - pos.y, next.z - pos.z);
      expect(jump, `step ${i}`).toBeLessThanOrEqual(0.2);
      if (next.z > 80.55 && next.z < 82.05) {
        crossed = true;
        lowWhileCrossing = Math.min(lowWhileCrossing, route.debugFight().gate);
      }
    }
    const done = route.captureState().player;
    expect(goal).toBe(goals.length);
    expect(done.z).toBeGreaterThan(83);
    expect(crossed).toBe(true);
    expect(lowWhileCrossing).toBeGreaterThan(MOVEMENT.standHeight + 0.4);
    route.dispose();
  }, 20000);
});

describe('priests and static blocks', () => {
  it('steers a chasing priest around a block instead of through it', async () => {
    const R = await loadRapier();
    const route = createRoute(R, { priestCount: 1, godMode: true });
    const block = ARENA_BLOCKS[0];
    route.debugMovePriest(0, { x: block.x, y: 0.9, z: block.z - block.d / 2 - 1.3 });
    route.place({ x: block.x, y: 1.05, z: block.z + block.d / 2 + 2.4 });
    let closest = Infinity;
    let past = false;
    for (let i = 0; i < 480; i += 1) {
      route.step(FIXED_DT_MS, quiet);
      const priest = route.debugPriests()[0];
      expect(overlapsBlock(priest, block), `${priest.x.toFixed(2)},${priest.z.toFixed(2)}`).toBe(false);
      const player = route.captureState().player;
      closest = Math.min(closest, Math.hypot(priest.x - player.x, priest.z - player.z));
      if (priest.z > block.z + block.d / 2 + 0.2) past = true;
    }
    expect(past).toBe(true);
    expect(closest).toBeLessThan(3);
    route.dispose();
  }, 20000);
});

describe('soul credit', () => {
  it('credits the full priest and urn totals, including a kill against each room', async () => {
    const R = await loadRapier();
    const route = createRoute(R, { priestCount: 1, unlockedChargeTier: 3, godMode: true });
    const steps = Math.ceil(1.5 / (FIXED_DT_MS / 1000));
    for (const room of ROOMS) {
      const before = route.orbs();
      expect(route.debugResetPriest(0, room.priest), room.id).toBe(true);
      route.place(room.player);
      expect(route.debugKillPriest(0), room.id).toBe(true);
      stepTimes(route, steps);
      expect(route.orbs() - before, room.id).toBe(DROP_VALUES.priest);
      expect(route.debugLoot().some((item) => item.kind === 'soul'), room.id).toBe(false);
    }

    const urns = [...MAIN_URNS, ...OPTIONAL_URNS];
    let clock = 1000;
    for (const urn of urns) {
      if (urn.id === 'C') {
        route.place({ x: urn.x, y: 1.05, z: urn.z + 1.3 }, Math.PI);
        route.step(FIXED_DT_MS, {
          ...quiet,
          events: [
            { kind: 'key', code: 'ShiftLeft', pressed: true, shift: false, alt: false, time: clock },
            { kind: 'key', code: 'KeyE', pressed: true, shift: true, alt: false, time: clock + 900 },
          ],
        });
        clock += 1000;
        for (let i = 0; i < 40 && !route.debugFight().coral; i += 1) route.step(FIXED_DT_MS, quiet);
        expect(route.debugFight().coral).toBe(true);
        route.step(FIXED_DT_MS, {
          ...quiet,
          events: [{ kind: 'key', code: 'ShiftLeft', pressed: false, time: clock }],
        });
        stepTimes(route, steps);
      }
      const standY = urn.y > 1.5 ? urn.y + 0.7 : 1.05;
      route.place({ x: urn.x, y: standY, z: urn.z + (urn.y > 1.5 ? 0 : 0.7) });
      const before = route.orbs();
      clock += 80;
      route.step(FIXED_DT_MS, {
        ...quiet,
        events: [{ kind: 'mouse', button: 0, pressed: true, shift: false, alt: false, time: clock }],
      });
      stepTimes(route, steps);
      expect(route.orbs() - before, urn.id).toBe(urn.value);
    }
    route.dispose();
  }, 30000);
});

describe('contextual hints', () => {
  it('keeps the copy in one config and queues the aggro, damage, and vent lines', () => {
    expect(HINTS.crouch).toBe('Tap Left Shift to Crouch');
    expect(HINTS.jump).toBe('Tap Space once to Jump, tap again to Double Jump');
    expect(hintText('coral', 1)).toBe(HINTS.coralLocked);
    expect(hintText('coral', 3)).toBe(HINTS.coralOpen);
    expect(HINT_ZONES.map((zone) => zone.hint)).toEqual([
      'crouch', 'jump', 'brazier', 'brazier', 'crank', 'coral',
    ]);
    expect(HINT_ZONES.some((zone) => /rubble|urn-a|urn-b|solution/i.test(zone.id))).toBe(false);

    const hints = createHintDirector();
    const blocked = { blocked: true, position: null };
    hints.step(16, { ...blocked, aggroIds: ['priest-0'] });
    expect(hints.step(16, blocked).opacity).toBe(0);
    const attack = hints.step(16, { blocked: false });
    expect(attack.text).toBe(HINTS.attack);
    expect(attack.opacity).toBe(1);
    hints.step(HINTS.holdMs + HINTS.fadeMs, { blocked: false });
    const block = hints.step(16, { blocked: false });
    expect(block.text).toBe(HINTS.block);

    const second = createHintDirector();
    second.step(16, { aggroIds: ['a', 'b'] });
    second.step(HINTS.holdMs + HINTS.fadeMs, {});
    second.step(HINTS.holdMs + HINTS.fadeMs, {});
    const heavy = second.step(16, {});
    expect(heavy.text).toBe(HINTS.heavy);

    const hurt = createHintDirector();
    hurt.step(16, { damaged: true, blocked: true });
    expect(hurt.step(16, {}).text).toBe(HINTS.dodge);
    const vent = createHintDirector();
    expect(vent.step(16, { vented: true }).text).toBe(HINTS.vent);

    const off = createHintDirector({ enabled: false });
    expect(off.step(16, { aggroIds: ['a'], damaged: true, vented: true }).text).toBe('');
  });

  it('shows the crouch hint after dialogue and fades it on leaving the zone', async () => {
    const R = await loadRapier();
    const route = createRoute(R, { priestCount: 0, godMode: true });
    const crouch = HINT_ZONES.find((zone) => zone.hint === 'crouch');
    route.place({ x: 0, y: 1.05, z: (crouch.minZ + crouch.maxZ) / 2 });
    route.step(FIXED_DT_MS, quiet);
    expect(route.debugHint().opacity).toBe(0);

    let shown = null;
    for (let i = 0; i < 620 && !shown; i += 1) {
      route.step(FIXED_DT_MS, quiet);
      const hint = route.debugHint();
      if (hint.opacity > 0.9 && hint.text) shown = hint;
    }
    expect(shown?.text).toBe(HINTS.crouch);

    route.place({ x: 0, y: 1.05, z: 7.4 });
    const fadeSteps = Math.ceil(HINTS.fadeMs / FIXED_DT_MS) + 2;
    stepTimes(route, fadeSteps);
    expect(route.debugHint().opacity).toBe(0);
    route.dispose();

    const silent = createRoute(R, { priestCount: 0, hints: false });
    silent.place({ x: 0, y: 1.05, z: (crouch.minZ + crouch.maxZ) / 2 });
    stepTimes(silent, 620);
    expect(silent.debugHint().text).toBe('');
    silent.dispose();
  }, 20000);
});
