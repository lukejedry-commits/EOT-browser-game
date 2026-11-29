import { describe, expect, it } from 'vitest';
import { COMBAT, FRAMES, createCombatClock } from '../src/config/combat.js';
import { KEYMAP, createActionResolver } from '../src/config/keymap.js';
import { PRIEST } from '../src/config/damage.js';
import { MOVEMENT } from '../src/config/movement.js';
import { BREAKABLES } from '../src/scenes/level-data.js';
import { ANIM } from '../src/config/anim.js';
import { priestPose, swingPose } from '../src/combat/pose.js';
import { tryBreak } from '../src/combat/breakables.js';
import {
  PATH_DOOR,
  TIDE_GATE,
  createPathDoor,
  createTideGate,
  doorPassable,
  idolWindowS,
  openingClears,
  shouldHoldDoor,
  stepPathDoor,
  stepTideGate,
} from '../src/puzzle/mechanisms.js';
import { DOOR_HOLD_S, GATE_PUSH_IN_S } from '../src/camera/holds.js';
import { attachInput, createInputBuffer, formatInputLine } from '../src/core/input.js';
import { FIXED_DT_MS } from '../src/core/time.js';
import { loadRapier } from '../src/physics/world.js';
import { createRoute } from '../src/scenes/route.js';

function press(partial) {
  return { pressed: true, shift: false, alt: false, ...partial };
}

const quiet = {
  input: { isDown: () => false },
  settings: { quality: 'high', inputDevice: 'keyboard' },
  events: [],
};

describe('heavy fires on E or click and does not restart the charge', () => {
  it('Shift down, E down, Shift up is one heavy and neither a vent nor a crouch', () => {
    const resolver = createActionResolver(KEYMAP, 3);
    const actions = resolver.push([
      press({ kind: 'key', code: 'ShiftLeft', time: 0 }),
      press({ kind: 'key', code: 'KeyE', time: 600, shift: true }),
      { kind: 'key', code: 'ShiftLeft', pressed: false, time: 700 },
    ], 700);
    const heavies = actions.filter((item) => item.action === 'heavy');
    expect(heavies).toHaveLength(1);
    expect(heavies[0].chargeMs).toBe(600);
    expect(heavies[0].tier).toBe(2);
    expect(heavies[0].via).toBe('key');
    expect(actions.some((item) => item.action === 'crouch')).toBe(false);
    expect(actions.some((item) => item.type === 'emberVent')).toBe(false);
    expect(resolver.charging()).toBe(false);
    expect(resolver.charge01()).toBe(0);
  });

  it('Shift+click fires on mousedown and Shift release does nothing', () => {
    const resolver = createActionResolver(KEYMAP, 3);
    resolver.push([press({ kind: 'key', code: 'ShiftLeft', time: 0 })], 0);
    const fired = resolver.push([
      press({ kind: 'mouse', button: 0, time: 600, shift: true }),
    ], 600);
    expect(fired.filter((item) => item.action === 'heavy')).toHaveLength(1);
    expect(fired.find((item) => item.action === 'heavy').chargeMs).toBe(600);
    expect(resolver.charging()).toBe(false);
    expect(resolver.charge01()).toBe(0);
    const later = resolver.push([], 900);
    expect(later.some((item) => item.type === 'chargeTier' && item.tier > 0)).toBe(false);
    expect(resolver.charging()).toBe(false);
    const released = resolver.push([
      { kind: 'key', code: 'ShiftLeft', pressed: false, time: 950 },
    ], 950);
    expect(released.some((item) => item.action === 'heavy')).toBe(false);
    expect(released.some((item) => item.action === 'crouch')).toBe(false);
    expect(released.some((item) => item.type === 'emberVent')).toBe(false);
  });

  it('does not swallow the click into a crouch tap', () => {
    const resolver = createActionResolver();
    const actions = resolver.push([
      press({ kind: 'key', code: 'ShiftLeft', time: 0 }),
      press({ kind: 'mouse', button: 0, time: 80, shift: true }),
      { kind: 'key', code: 'ShiftLeft', pressed: false, time: 120 },
    ], 120);
    expect(actions.filter((item) => item.action === 'heavy')).toHaveLength(1);
    expect(actions.some((item) => item.action === 'crouch')).toBe(false);
    expect(actions.some((item) => item.action === 'light')).toBe(false);
  });

  it('counts pointerdown as the click and ignores the matching mousedown', () => {
    const resolver = createActionResolver(KEYMAP, 3);
    const actions = resolver.push([
      press({ kind: 'key', code: 'ShiftLeft', time: 0 }),
      press({ kind: 'pointer', button: 0, time: 400, shift: true }),
      press({ kind: 'mouse', button: 0, time: 402, shift: true }),
    ], 402);
    expect(actions.filter((item) => item.action === 'heavy')).toHaveLength(1);
    expect(actions.find((item) => item.action === 'heavy').chargeMs).toBe(400);
  });

  it('still vents a Shift release that never got E or a click', () => {
    const resolver = createActionResolver(KEYMAP, 3);
    resolver.push([press({ kind: 'key', code: 'ShiftLeft', time: 0 })], 0);
    const released = resolver.push([
      { kind: 'key', code: 'ShiftLeft', pressed: false, time: 500 },
    ], 500);
    expect(released.some((item) => item.action === 'heavy')).toBe(false);
    expect(released.some((item) => item.type === 'emberVent' && item.tier === 2)).toBe(true);
  });

  it('keeps hold-LMB opt-in and does not make it the default', () => {
    expect(KEYMAP.heavyMode).toBe('shiftClick');
    expect(KEYMAP.altHeavy).toBe(false);
    const hold = createActionResolver({ ...KEYMAP, heavyMode: 'holdLMB' }, 3);
    hold.push([press({ kind: 'mouse', button: 0, time: 0 })], 0);
    const early = hold.push([], 299);
    expect(early.some((item) => item.action === 'heavy')).toBe(false);
    const late = hold.push([], 300);
    expect(late.some((item) => item.action === 'heavy')).toBe(true);
  });
});

describe('breakables follow the heavy tier', () => {
  function heavyAt(ms, via) {
    const resolver = createActionResolver(KEYMAP, 3);
    const event = via === 'key'
      ? press({ kind: 'key', code: 'KeyE', time: ms, shift: true })
      : press({ kind: 'mouse', button: 0, time: ms, shift: true });
    const actions = resolver.push([
      press({ kind: 'key', code: 'ShiftLeft', time: 0 }),
      event,
    ], ms);
    return actions.find((item) => item.action === 'heavy');
  }

  function activeHit(heavy, block) {
    const clock = createCombatClock();
    clock.startHeavy(heavy.chargeMs > 0);
    let guard = 0;
    while (clock.phase() !== 'active' && guard < 80) {
      clock.step(16);
      guard += 1;
    }
    expect(clock.phase()).toBe('active');
    expect(clock.moveId()).toBe('heavy');
    return tryBreak({ ...block, broken: false }, {
      moveId: 'heavy',
      tier: heavy.tier,
      active: true,
      x: block.x,
      z: block.z - 1.2,
      facing: 0,
    });
  }

  it('breaks Tide Gate rubble at every tier, and the coral wall only at its tier', () => {
    const rubble = BREAKABLES.find((block) => block.id === 'rubble');
    const coral = BREAKABLES.find((block) => block.id === 'coral');
    expect(rubble.minTier).toBe(1);
    expect(coral.minTier).toBe(3);
    for (const via of ['key', 'mouse']) {
      for (const ms of [100, 500, 900]) {
        const heavy = heavyAt(ms, via);
        expect(heavy.tier).toBe(ms < COMBAT.tier2Ms ? 1 : ms < COMBAT.tier3Ms ? 2 : 3);
        expect(activeHit(heavy, rubble)).toBe(true);
        expect(activeHit(heavy, coral)).toBe(heavy.tier >= coral.minTier);
      }
    }
  });
});

describe('swing poses track the active window', () => {
  it('cocks the heavy during startup and trails only while it is active', () => {
    const wind = swingPose('heavy', 440, FRAMES.heavy, { tier: 3 });
    const strike = swingPose('heavy', FRAMES.heavy.startup + 60, FRAMES.heavy, { tier: 3 });
    const back = swingPose('heavy', FRAMES.heavy.startup + FRAMES.heavy.active + 40, FRAMES.heavy, { tier: 3 });
    expect(wind.phase).toBe('startup');
    expect(wind.trail).toBe(0);
    expect(strike.phase).toBe('active');
    expect(strike.trail).toBe(1);
    expect(strike.armPitch).toBeGreaterThan(wind.armPitch);
    expect(back.phase).toBe('recovery');
    expect(back.trail).toBe(0);
    const small = swingPose('heavy', 440, FRAMES.heavy, { tier: 1 });
    const rest = ANIM.player.restPitch;
    expect(Math.abs(wind.armPitch - rest)).toBeGreaterThan(Math.abs(small.armPitch - rest));
  });

  it('alternates light arcs and keeps the priest tell up for the whole windup', () => {
    const left = swingPose('light1', 120 + 40, FRAMES.light[0]);
    const right = swingPose('light2', 120 + 40, FRAMES.light[1]);
    expect(left.trail).toBe(1);
    expect(right.trail).toBe(1);
    expect(Math.sign(left.armRoll)).not.toBe(Math.sign(right.armRoll));
    const wind = priestPose({ state: 'windup', timer: 400, phase: 'windup' }, PRIEST);
    const gap = priestPose({ state: 'swing', timer: 200, phase: 'gap' }, PRIEST);
    const hit = priestPose({ state: 'swing', timer: 40, phase: 'active' }, PRIEST);
    const slump = priestPose({ state: 'recover', timer: 300, phase: 'recover' }, PRIEST);
    expect(wind.trail).toBe(0);
    expect(wind.armPitch).toBeLessThan(0);
    expect(gap.armPitch).toBeLessThan(0);
    expect(hit.trail).toBe(1);
    expect(slump.lean).toBeGreaterThan(0.2);
    expect(PRIEST.hitActiveMs).toBe(150);
    expect(PRIEST.hitGapMs).toBe(300);
    expect(PRIEST.recoverMs).toBe(600);
  });
});

describe('doors take time and do not crush', () => {
  it('keeps the gate blocking at 0.2 s and passable after the full raise', () => {
    expect(TIDE_GATE.holdS).toBe(1.5);
    expect(idolWindowS()).toBeCloseTo(1.5 + 4 * Math.sqrt(1 - 1.4 / 3.5), 5);
    expect(TIDE_GATE.raiseS).toBe(3);
    expect(TIDE_GATE.sinkS).toBe(4);
    const early = createTideGate();
    stepTideGate(early, 0.2, { cranking: true });
    expect(openingClears(early.height, MOVEMENT.crouchHeight)).toBe(false);
    expect(openingClears(early.height, MOVEMENT.standHeight)).toBe(false);
    const open = createTideGate();
    stepTideGate(open, TIDE_GATE.raiseS, { cranking: true });
    expect(open.height).toBeCloseTo(TIDE_GATE.travelM, 4);
    expect(openingClears(open.height, MOVEMENT.standHeight)).toBe(true);

    const sinking = createTideGate();
    stepTideGate(sinking, TIDE_GATE.raiseS, { cranking: true });
    let elapsed = 0;
    while (sinking.height > TIDE_GATE.idolHeightM + 1e-4 && elapsed < 8) {
      stepTideGate(sinking, 1 / 60, { cranking: false });
      elapsed += 1 / 60;
    }
    expect(elapsed).toBeGreaterThan(idolWindowS() - 0.05);
    expect(elapsed).toBeLessThan(idolWindowS() + 0.05);
    expect(sinking.wedged).toBe(false);
  });

  it('stops a sinking gate above Korrath and wedges onto a seated idol', () => {
    const held = createTideGate();
    stepTideGate(held, TIDE_GATE.raiseS, { cranking: true });
    stepTideGate(held, TIDE_GATE.holdS + TIDE_GATE.sinkS, { cranking: false, obstructY: 2.2 });
    expect(held.height).toBeCloseTo(2.2, 2);
    expect(held.wedged).toBe(false);

    const seated = createTideGate();
    stepTideGate(seated, TIDE_GATE.raiseS, { cranking: true });
    const events = stepTideGate(seated, TIDE_GATE.holdS + TIDE_GATE.sinkS, { cranking: false, seat: true });
    expect(seated.wedged).toBe(true);
    expect(seated.height).toBeCloseTo(TIDE_GATE.idolHeightM, 4);
    expect(events.some((event) => event.type === 'wedge')).toBe(true);
  });

  it('opens the path door in 1.5 to 2.5 s and reverses a close onto Korrath', () => {
    expect(PATH_DOOR.openS).toBeGreaterThanOrEqual(1.5);
    expect(PATH_DOOR.openS).toBeLessThanOrEqual(2.5);
    expect(DOOR_HOLD_S).toBe(1.5);
    expect(GATE_PUSH_IN_S).toBe(3);
    expect(shouldHoldDoor({ offscreen: true, enemiesEngaged: false })).toBe(true);
    expect(shouldHoldDoor({ offscreen: true, enemiesEngaged: true })).toBe(false);
    expect(shouldHoldDoor({ offscreen: false, enemiesEngaged: false })).toBe(false);

    const door = createPathDoor();
    stepPathDoor(door, 0.2, { pull: true });
    expect(door.phase).toBe('lever');
    expect(doorPassable(door)).toBe(false);
    let t = 0.2;
    while (!doorPassable(door) && t < 6) {
      stepPathDoor(door, 1 / 60, { pull: false });
      t += 1 / 60;
    }
    expect(t).toBeGreaterThan(PATH_DOOR.leverS + 1.2);
    expect(t).toBeLessThan(PATH_DOOR.leverS + PATH_DOOR.openS + 0.05);
    expect(doorPassable(door)).toBe(true);

    const closing = createPathDoor();
    closing.phase = 'closing';
    closing.u = 0.5;
    closing.open = 0.5;
    const reversed = stepPathDoor(closing, 1 / 60, { playerInside: true });
    expect(reversed.some((event) => event.type === 'reverse')).toBe(true);
    expect(closing.phase).toBe('opening');
    expect(closing.u).toBeGreaterThan(0.5);
  });
});

describe('mousedown is recorded when Shift is held', () => {
  it('prevents selection on the canvas and still stores button, shiftKey, and target', () => {
    const buffer = createInputBuffer();
    const listeners = new Map();
    const target = {
      addEventListener(type, fn) { listeners.set(type, fn); },
      removeEventListener(type) { listeners.delete(type); },
    };
    const detach = attachInput(buffer, target, { getNow: () => 25 });
    let prevented = 0;
    const canvas = {
      id: 'view',
      tagName: 'CANVAS',
      closest() { return null; },
    };
    listeners.get('mousedown')({
      button: 0,
      shiftKey: true,
      altKey: false,
      ctrlKey: false,
      target: canvas,
      preventDefault() { prevented += 1; },
    });
    const button = {
      id: '',
      tagName: 'BUTTON',
      closest(sel) { return sel.includes('button') ? button : null; },
    };
    listeners.get('mousedown')({
      button: 0,
      shiftKey: false,
      altKey: false,
      ctrlKey: false,
      target: button,
      preventDefault() { prevented += 1; },
    });
    const events = buffer.consumeUpTo(25);
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({ kind: 'mouse', button: 0, pressed: true, shift: true, target: '#view' });
    expect(prevented).toBe(1);
    expect(formatInputLine(events[0])).toBe('mouse down btn=0 shiftKey=true target=#view');
    detach();
  });
});

describe('the route plays a heavy and raises the gate over time', () => {
  it('damages a priest from Shift+click and does not keep charging', async () => {
    const R = await loadRapier();
    const route = createRoute(R, { unlockedChargeTier: 3, priestCount: 1, godMode: true });
    route.place({ x: -8, y: 1.05, z: 54.2 });
    route.step(FIXED_DT_MS, {
      ...quiet,
      events: [
        press({ kind: 'key', code: 'ShiftLeft', time: 0 }),
        press({ kind: 'mouse', button: 0, time: 600, shift: true }),
      ],
    });
    let fight = route.debugFight();
    expect(fight.moveId).toBe('heavy');
    expect(fight.charging).toBe(false);
    expect(fight.lastNote).toMatch(/^heavy ok/);
    let hp = 40;
    for (let i = 0; i < 40 && hp >= 40; i += 1) {
      route.step(FIXED_DT_MS, quiet);
      hp = route.debugFight().priests[0].hp;
    }
    expect(hp).toBeLessThan(40);
    route.step(FIXED_DT_MS, {
      ...quiet,
      events: [{ kind: 'key', code: 'ShiftLeft', pressed: false, time: 900 }],
    });
    fight = route.debugFight();
    expect(fight.charging).toBe(false);
    expect(fight.lastNote).not.toMatch(/emberVent|rejected/);
    route.dispose();
  }, 20000);

  it('flashes a whiffed heavy and blocks the gate until the raise finishes', async () => {
    const R = await loadRapier();
    const route = createRoute(R, { unlockedChargeTier: 3, priestCount: 0, godMode: true });
    route.step(FIXED_DT_MS, {
      ...quiet,
      events: [
        press({ kind: 'key', code: 'ShiftLeft', time: 0 }),
        press({ kind: 'key', code: 'KeyE', time: 200, shift: true }),
      ],
    });
    let flashed = false;
    for (let i = 0; i < 30 && !flashed; i += 1) {
      route.step(FIXED_DT_MS, quiet);
      const fight = route.debugFight();
      if (fight.phase === 'active') flashed = fight.swingFlash;
    }
    expect(flashed).toBe(true);
    route.dispose();

    const gate = createRoute(R, { priestCount: 0 });
    gate.place({ x: 7.2, y: 1.05, z: 73 });
    const holding = {
      input: { isDown: (code) => code === 'KeyF' },
      settings: quiet.settings,
      events: [],
    };
    let time = 0;
    let heardCrank = false;
    while (time < 200) {
      gate.step(FIXED_DT_MS, holding);
      time += FIXED_DT_MS;
    }
    expect(openingClears(gate.debugFight().gate, MOVEMENT.standHeight)).toBe(false);
    while (time < TIDE_GATE.raiseS * 1000 + 50) {
      gate.step(FIXED_DT_MS, holding);
      time += FIXED_DT_MS;
      if (gate.debugFight().bark === 'bark_gate_crank') heardCrank = true;
    }
    const raised = gate.debugFight();
    expect(openingClears(raised.gate, MOVEMENT.standHeight)).toBe(true);
    expect(raised.propHold).toBe(false);
    expect(heardCrank).toBe(true);
    gate.dispose();
  }, 20000);
});
