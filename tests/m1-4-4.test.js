import { describe, expect, it } from 'vitest';
import { ARENA_CLEAR, DROP_VALUES, GATE_SOLVED_BURST, MAIN_URNS, OPTIONAL_URNS, CRANK_FIRST_WAVE } from '../src/config/economy.js';
import { ARENA_WAVE_PRIESTS } from '../src/config/damage.js';
import { createOrbPool } from '../src/fx/orbs.js';
import { FIXED_DT_MS } from '../src/core/time.js';
import { loadRapier } from '../src/physics/world.js';
import { BACKDROP_DRAWS } from '../src/scenes/backdrop.js';
import {
  BOUNDARY_DRESSING,
  BOUNDARY_PROBES,
  GATE_PROBE_X,
  GATE_PROBE_Z,
  GATE_SLAB,
  GATE_WALL,
  insidePlayable,
  widestUnsealedGap,
} from '../src/scenes/level-data.js';
import { createRoute } from '../src/scenes/route.js';

const quiet = {
  input: { isDown: () => false },
  settings: { quality: 'high', inputDevice: 'keyboard' },
  events: [],
};

function stepWish(route, wish, steps, eventsFor) {
  let left = false;
  let farZ = -Infinity;
  for (let i = 0; i < steps; i += 1) {
    route.step(FIXED_DT_MS, {
      ...quiet,
      wish,
      events: eventsFor ? eventsFor(i) : [],
    });
    const pos = route.captureState().player;
    farZ = Math.max(farZ, pos.z);
    if (!insidePlayable(pos)) left = true;
  }
  return { left, farZ, pos: route.captureState().player };
}

describe('tide gate seal', () => {
  it('leaves no joint wider than 0.3 m once the portcullis is counted', () => {
    const gap = widestUnsealedGap(
      GATE_WALL,
      [-14, 14],
      [[GATE_SLAB.x - GATE_SLAB.halfX, GATE_SLAB.x + GATE_SLAB.halfX]],
    );
    expect(gap).toBeLessThanOrEqual(0.3);
    for (const piece of GATE_WALL) {
      expect(piece.h).toBeGreaterThanOrEqual(5);
      expect(piece.y - piece.h / 2).toBeLessThanOrEqual(0.05);
    }
    for (const piece of BOUNDARY_DRESSING) {
      if (piece.solid) expect(piece.h, piece.id).toBeGreaterThanOrEqual(1);
    }
  });

  it('stops a walk, a crouch, and a double jump at every gate gap', async () => {
    const R = await loadRapier();
    const route = createRoute(R, { priestCount: 0, godMode: true });
    expect(route.debugFight().wedged).toBe(false);
    const modes = ['walk', 'crouch', 'jump'];
    let clock = 5000;
    for (const x of GATE_PROBE_X) {
      const onLedge = x > 6.4 && x < 10;
      for (const mode of modes) {
        route.place({
          x,
          y: onLedge ? 2.7 : 1.05,
          z: onLedge ? 79.1 : GATE_PROBE_Z,
        });
        clock += 200;
        if (mode === 'crouch') {
          route.step(FIXED_DT_MS, {
            ...quiet,
            events: [
              { kind: 'key', code: 'ShiftLeft', pressed: true, shift: false, alt: false, time: clock },
              { kind: 'key', code: 'ShiftLeft', pressed: false, shift: false, alt: false, time: clock + 80 },
            ],
          });
          expect(route.captureState().crouching, `${mode} @ ${x}`).toBe(true);
          clock += 120;
        }
        const driven = stepWish(route, { x: 0, z: 1 }, 80, (i) => {
          if (mode !== 'jump' || (i !== 0 && i !== 12)) return [];
          clock += 40;
          return [{ kind: 'key', code: 'Space', pressed: true, shift: false, alt: false, time: clock }];
        });
        expect(driven.farZ, `${mode} @ ${x}`).toBeLessThan(82.3);
        expect(route.debugFight().wedged, `${mode} @ ${x}`).toBe(false);
      }
    }
    route.dispose();
  }, 60000);
});

describe('level bounds', () => {
  it('keeps a walking capsule inside the level along every exterior edge', async () => {
    const R = await loadRapier();
    const route = createRoute(R, { priestCount: 0, godMode: true });
    for (const probe of BOUNDARY_PROBES) {
      route.place({ x: probe.x, y: 1.05, z: probe.z });
      const driven = stepWish(route, { x: probe.wx, z: probe.wz }, 45);
      expect(driven.left, probe.id).toBe(false);
      expect(insidePlayable(driven.pos), probe.id).toBe(true);
    }
    route.dispose();
  }, 60000);
});

describe('drops and urns', () => {
  it('draws soul shards from a declared color attribute', () => {
    const pool = createOrbPool();
    expect(pool.points.material.vertexShader).toMatch(/attribute vec3 color/);
    pool.burst({ x: 0, y: 1, z: 0 }, 'soul', 8);
    pool.burst({ x: 1, y: 1, z: 0 }, 'health', 4);
    pool.burst({ x: 2, y: 1, z: 0 }, 'mp', 4);
    expect(pool.liveCount('soul')).toBe(8);
    expect(pool.liveCount('health')).toBe(4);
    expect(pool.liveCount('mp')).toBe(4);
    pool.step(16);
    expect(pool.liveCount('soul')).toBe(8);
  });

  it('spawns one soul, one health, and one MP instance per priest, and a soul per urn', async () => {
    const R = await loadRapier();
    const route = createRoute(R, { priestCount: 1, godMode: true, soulsLog: true });
    expect(route.debugUrns().map((urn) => urn.id).sort()).toEqual(
      [...MAIN_URNS, ...OPTIONAL_URNS].map((urn) => urn.id).sort(),
    );
    expect(MAIN_URNS.reduce((sum, urn) => sum + urn.value, 0)).toBe(235);
    for (const urn of route.debugUrns()) expect(urn.mesh, urn.id).toBe(true);

    route.debugMovePriest(0, { x: -8, y: 0.9, z: 56 });
    route.place({ x: -8, y: 1.05, z: 66 });
    expect(route.debugKillPriest(0)).toBe(true);
    for (let i = 0; i < 6; i += 1) route.step(FIXED_DT_MS, quiet);
    const drops = route.debugDrops();
    expect(drops.souls).toBe(1);
    expect(drops.health).toBe(1);
    expect(drops.mp).toBe(1);
    expect(drops.shards).toBeGreaterThanOrEqual(6);
    expect(drops.healthSprites).toBeGreaterThanOrEqual(3);
    expect(drops.mpSprites).toBeGreaterThanOrEqual(3);
    expect(drops.ground).toBeGreaterThanOrEqual(2);

    route.place({ x: -8, y: 1.05, z: 58 });
    for (let i = 0; i < 50; i += 1) route.step(FIXED_DT_MS, quiet);
    expect(route.orbs()).toBe(DROP_VALUES.priest);
    expect(route.soulLog().some((line) => line.includes(`+${DROP_VALUES.priest}`) && line.includes(`expected ${DROP_VALUES.priest}`))).toBe(true);

    const urn = MAIN_URNS.find((item) => item.id === 'lip');
    const before = route.orbs();
    route.place({ x: urn.x, y: 1.05, z: urn.z + 0.8 });
    route.step(FIXED_DT_MS, {
      ...quiet,
      events: [{ kind: 'mouse', button: 0, pressed: true, shift: false, alt: false, time: 8000 }],
    });
    route.step(FIXED_DT_MS, quiet);
    const shown = route.debugDrops();
    expect(shown.souls).toBeGreaterThanOrEqual(1);
    expect(shown.shards).toBeGreaterThanOrEqual(6);
    for (let i = 0; i < 50; i += 1) route.step(FIXED_DT_MS, quiet);
    expect(route.orbs() - before).toBe(urn.value);
    route.dispose();
  }, 20000);

  it('keeps the design totals in config and shows the wave that actually spawns', () => {
    const arena = ARENA_CLEAR.priests * DROP_VALUES.priest
      + ARENA_CLEAR.guards * DROP_VALUES.guard
      + ARENA_CLEAR.diviners * DROP_VALUES.diviner
      + ARENA_CLEAR.burst;
    expect(arena).toBe(500);
    const crank = CRANK_FIRST_WAVE.priests * DROP_VALUES.priest
      + CRANK_FIRST_WAVE.diviners * DROP_VALUES.diviner;
    const byB2 = arena
      + MAIN_URNS.reduce((sum, urn) => sum + urn.value, 0)
      + crank
      + GATE_SOLVED_BURST;
    expect(byB2).toBe(1050);
    expect(ARENA_WAVE_PRIESTS * DROP_VALUES.priest).toBe(75);
  });
});

describe('ashdod backdrop', () => {
  it('stays inside eight draws and hides the far skyline on low', async () => {
    expect(BACKDROP_DRAWS).toBeLessThanOrEqual(8);
    const R = await loadRapier();
    const route = createRoute(R, { priestCount: 3, godMode: true });
    const dressed = route.debugDressing();
    expect(dressed.backdropDraws).toBeLessThanOrEqual(8);
    expect(dressed.skyline).toBe(true);
    expect(dressed.draws).toBeLessThanOrEqual(70);
    expect(dressed.staticBatch).toBeGreaterThan(10);
    route.step(FIXED_DT_MS, {
      ...quiet,
      settings: { quality: 'low', inputDevice: 'keyboard' },
    });
    const low = route.debugDressing();
    expect(low.skyline).toBe(false);
    expect(low.smoke).toBe(false);
    route.dispose();
  }, 20000);
});
