import { describe, expect, it } from 'vitest';
import { KEYMAP, createActionResolver } from '../src/config/keymap.js';
import { CORAL_WALL, MAIN_URNS, OPTIONAL_URNS } from '../src/config/economy.js';
import { actionReadout } from '../src/ui/hud.js';
import { LOOT } from '../src/combat/loot.js';
import { FIXED_DT_MS } from '../src/core/time.js';
import { loadRapier } from '../src/physics/world.js';
import {
  ARENA_BLOCKS,
  GATE_PUSH_ZONE,
  SPAWN,
  containsZone,
} from '../src/scenes/level-data.js';
import { createRoute } from '../src/scenes/route.js';

function press(partial) {
  return { pressed: true, shift: false, alt: false, ...partial };
}

const quiet = {
  input: { isDown: () => false },
  settings: { quality: 'high', inputDevice: 'keyboard' },
  events: [],
};

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };
const STATIC = 6 | 8;

function overlapsStatic(R, world, point, radius = LOOT.radius) {
  const shape = new R.Ball(radius);
  const hit = world.intersectionWithShape(
    { x: point.x, y: point.y, z: point.z },
    IDENTITY,
    shape,
    STATIC,
  );
  return Boolean(hit);
}

function stepTimes(route, count, eventsFor) {
  for (let i = 0; i < count; i += 1) {
    route.step(FIXED_DT_MS, eventsFor ? eventsFor(i) : quiet);
  }
}

describe('heavy readout', () => {
  it('keeps heavy T2 when the same step also clears the charge', () => {
    const resolver = createActionResolver(KEYMAP, 3);
    const actions = resolver.push([
      press({ kind: 'key', code: 'ShiftLeft', time: 0 }),
      press({ kind: 'key', code: 'KeyE', time: 600, shift: true }),
      { kind: 'key', code: 'ShiftLeft', pressed: false, time: 700 },
    ], 700);
    expect(actions.some((item) => item.action === 'heavy')).toBe(true);
    expect(actions.some((item) => item.type === 'chargeTier')).toBe(true);
    expect(actions.some((item) => item.action === 'crouch')).toBe(false);
    expect(actionReadout(actions)).toBe('heavy T2');

    const click = createActionResolver(KEYMAP, 3);
    const clicked = click.push([
      press({ kind: 'key', code: 'ShiftLeft', time: 0 }),
      press({ kind: 'mouse', button: 0, time: 600, shift: true }),
      { kind: 'key', code: 'ShiftLeft', pressed: false, time: 650 },
    ], 650);
    expect(actionReadout(clicked)).toBe('heavy T2');
    expect(clicked.some((item) => item.action === 'crouch')).toBe(false);
  });

  it('labels every heavy path with its tier', () => {
    const tier1 = createActionResolver(KEYMAP, 3);
    expect(actionReadout(tier1.push([
      press({ kind: 'key', code: 'ShiftLeft', time: 0 }),
      press({ kind: 'key', code: 'KeyE', time: 80, shift: true }),
    ], 80))).toBe('heavy T1');

    const tier3 = createActionResolver(KEYMAP, 3);
    expect(actionReadout(tier3.push([
      press({ kind: 'key', code: 'ShiftLeft', time: 0 }),
      press({ kind: 'mouse', button: 0, time: 900, shift: true }),
    ], 900))).toBe('heavy T3');

    const hold = createActionResolver({ ...KEYMAP, heavyMode: 'holdLMB' }, 3);
    hold.push([press({ kind: 'mouse', button: 0, time: 0 })], 0);
    expect(actionReadout(hold.push([], 300))).toBe('heavy T2');

    const alt = createActionResolver({ ...KEYMAP, altHeavy: true }, 1);
    expect(actionReadout(alt.push([
      press({ kind: 'mouse', button: 0, time: 10, alt: true }),
    ], 10))).toBe('heavy T1');
  });

  it('labels light combo hits, parry, block, dodge, and a vent', () => {
    expect(actionReadout([{ action: 'light' }], { moveId: 'light1' })).toBe('light 1');
    expect(actionReadout([{ action: 'light' }], { moveId: 'light4' })).toBe('light 4');
    expect(actionReadout([{ action: 'parry' }])).toBe('parry');
    expect(actionReadout([{ action: 'block' }])).toBe('block');
    expect(actionReadout([{ action: 'dodge' }])).toBe('dodge');
    expect(actionReadout([{ type: 'emberVent', tier: 2 }])).toBe('vent');
    expect(actionReadout([
      { action: 'heavy', tier: 2 },
      { type: 'chargeTier', tier: 0 },
    ])).toBe('heavy T2');
  });

  it('writes the HUD readout for Shift+E and Shift+click', async () => {
    const R = await loadRapier();
    const keyed = createRoute(R, { priestCount: 0, unlockedChargeTier: 3 });
    keyed.step(FIXED_DT_MS, {
      ...quiet,
      events: [
        press({ kind: 'key', code: 'ShiftLeft', time: 0 }),
        press({ kind: 'key', code: 'KeyE', time: 600, shift: true }),
        { kind: 'key', code: 'ShiftLeft', pressed: false, time: 700 },
      ],
    });
    expect(keyed.actionText).toBe('heavy T2');
    expect(keyed.debugFight().action).toBe('heavy T2');
    keyed.dispose();

    const clicked = createRoute(R, { priestCount: 0, unlockedChargeTier: 3 });
    clicked.step(FIXED_DT_MS, {
      ...quiet,
      events: [
        press({ kind: 'key', code: 'ShiftLeft', time: 0 }),
        press({ kind: 'mouse', button: 0, time: 100, shift: true }),
        { kind: 'key', code: 'ShiftLeft', pressed: false, time: 160 },
      ],
    });
    expect(clicked.actionText).toBe('heavy T1');
    clicked.dispose();
  }, 20000);

  it('posts every attack to the HUD readout', async () => {
    const R = await loadRapier();
    const route = createRoute(R, { priestCount: 0, unlockedChargeTier: 3, godMode: true });

    function tap(events) {
      route.step(FIXED_DT_MS, { ...quiet, events });
    }

    tap([press({ kind: 'mouse', button: 0, time: 0 })]);
    expect(route.actionText).toBe('light 1');
    tap([press({ kind: 'mouse', button: 0, time: 80 })]);
    expect(route.actionText).toBe('light 2');
    tap([press({ kind: 'mouse', button: 0, time: 160 })]);
    expect(route.actionText).toBe('light 3');

    tap([
      press({ kind: 'mouse', button: 2, time: 100 }),
      { kind: 'mouse', button: 2, pressed: false, time: 140 },
    ]);
    expect(route.actionText).toBe('parry');

    tap([
      press({ kind: 'key', code: 'ShiftLeft', time: 160 }),
      press({ kind: 'key', code: 'Space', time: 180, shift: true }),
    ]);
    expect(route.actionText).toBe('dodge');

    const blocker = createRoute(R, { priestCount: 0, unlockedChargeTier: 3, godMode: true });
    blocker.step(FIXED_DT_MS, {
      ...quiet,
      events: [press({ kind: 'mouse', button: 2, time: 0 })],
    });
    for (let i = 0; i < 12; i += 1) blocker.step(FIXED_DT_MS, quiet);
    expect(blocker.actionText).toBe('block');
    blocker.dispose();

    const venter = createRoute(R, { priestCount: 0, unlockedChargeTier: 3, godMode: true });
    venter.step(FIXED_DT_MS, {
      ...quiet,
      events: [press({ kind: 'key', code: 'ShiftLeft', time: 0 })],
    });
    for (let i = 0; i < 28; i += 1) venter.step(FIXED_DT_MS, quiet);
    venter.step(FIXED_DT_MS, {
      ...quiet,
      events: [{ kind: 'key', code: 'ShiftLeft', pressed: false, time: 500 }],
    });
    expect(venter.actionText).toBe('vent');
    venter.dispose();
    route.dispose();
  }, 20000);
});

describe('soul and orb drops', () => {
  it('settles a drop spawned inside the blocks past the gap outside them and in reach', async () => {
    const R = await loadRapier();
    const route = createRoute(R, { priestCount: 0, godMode: true });
    route.place(SPAWN);
    stepTimes(route, 1);
    for (const block of ARENA_BLOCKS) {
      const inside = overlapsStatic(R, route.world, {
        x: block.x,
        y: block.y,
        z: block.z,
      });
      expect(inside, block.id).toBe(true);
      route.debugSpawnDrop(
        { x: block.x, y: 0.2, z: block.z },
        { soul: 25, health: true, mp: true, id: block.id },
      );
    }
    stepTimes(route, 40);
    const loot = route.debugLoot();
    expect(loot).toHaveLength(ARENA_BLOCKS.length * 3);
    for (const item of loot) {
      const where = `${item.id} @ ${item.x.toFixed(2)},${item.y.toFixed(2)},${item.z.toFixed(2)}`;
      expect(overlapsStatic(R, route.world, item), where).toBe(false);
      expect(containsZone(GATE_PUSH_ZONE, item), where).toBe(false);
      expect(item.blocked, where).toBe(false);
      const block = ARENA_BLOCKS.find((entry) => item.id.startsWith(entry.id));
      const spot = { x: block.x, z: block.z - block.d / 2 - 0.55 };
      const reach = item.kind === 'soul' ? LOOT.magnetRange : LOOT.pickupRadius;
      const distance = Math.hypot(item.x - spot.x, item.z - spot.z);
      expect(distance, where).toBeLessThanOrEqual(reach);
    }

    const health = loot.find((item) => item.kind === 'health');
    route.place({ x: health.x, y: 1.05, z: health.z - 0.7 });
    stepTimes(route, 3);
    expect(route.debugLoot().some((item) => item.id === health.id)).toBe(false);

    for (const block of ARENA_BLOCKS) {
      route.place({
        x: block.x,
        y: 1.05,
        z: block.z - block.d / 2 - 0.55,
      });
      stepTimes(route, 45);
    }
    expect(route.orbs()).toBe(ARENA_BLOCKS.length * 25);
    expect(route.debugLoot().filter((item) => item.kind === 'soul')).toHaveLength(0);
    route.dispose();
  }, 20000);

  it('breaks every urn outside static colliders and the tide gate, then collects within 4 m', async () => {
    const R = await loadRapier();
    const route = createRoute(R, { priestCount: 0, unlockedChargeTier: 3, godMode: true });
    const urns = [...MAIN_URNS, ...OPTIONAL_URNS];
    expect(urns.map((urn) => urn.id)).toEqual(
      expect.arrayContaining(['lip', 'gate-mouth', 'crawl-exit', 'b2-side', 'A', 'B', 'C']),
    );
    const seen = new Map();

    function note() {
      for (const item of route.debugLoot()) {
        if (!item.id.startsWith('urn-') || seen.has(item.id)) continue;
        const home = { ...item.home };
        const where = `${item.id} home ${home.x.toFixed(2)},${home.y.toFixed(2)},${home.z.toFixed(2)}`;
        expect(overlapsStatic(R, route.world, home), where).toBe(false);
        expect(containsZone(GATE_PUSH_ZONE, home), where).toBe(false);
        const urn = urns.find((entry) => item.id === `urn-${entry.id}`);
        expect(Math.hypot(home.x - urn.x, home.z - urn.z), where).toBeLessThan(3.5);
        seen.set(item.id, home);
      }
    }

    route.step(FIXED_DT_MS, quiet);
    route.place({ x: CORAL_WALL.x, y: 1.05, z: CORAL_WALL.z - 1.6 });
    route.step(FIXED_DT_MS, {
      ...quiet,
      events: [
        press({ kind: 'key', code: 'ShiftLeft', time: 0 }),
        press({ kind: 'key', code: 'KeyE', time: 900, shift: true }),
      ],
    });
    note();
    for (let i = 0; i < 28 && !route.debugFight().coral; i += 1) {
      route.step(FIXED_DT_MS, quiet);
      note();
    }
    expect(route.debugFight().coral).toBe(true);
    route.step(FIXED_DT_MS, {
      ...quiet,
      events: [{ kind: 'key', code: 'ShiftLeft', pressed: false, time: 950 }],
    });
    note();

    let clock = 1000;
    for (const urn of urns) {
      if (route.debugUrns().find((item) => item.id === urn.id)?.broken) continue;
      route.place({ x: urn.x, y: Math.max(urn.y, 0.9), z: urn.z });
      clock += 100;
      route.step(FIXED_DT_MS, {
        ...quiet,
        events: [press({ kind: 'mouse', button: 0, time: clock })],
      });
      note();
    }

    for (const urn of urns) {
      expect(route.debugUrns().find((item) => item.id === urn.id)?.broken, urn.id).toBe(true);
      expect(seen.has(`urn-${urn.id}`), urn.id).toBe(true);
    }

    stepTimes(route, 50);
    const expected = urns.reduce((sum, urn) => sum + urn.value, 0);
    expect(route.orbs()).toBe(expected);
    expect(route.debugLoot().filter((item) => item.kind === 'soul')).toHaveLength(0);
    route.dispose();
  }, 20000);
});
