/**
 * Tide Gate crank and the arena-exit door. Times are seconds.
 * A full release holds at the top for `holdS`, then sinks with an ease-in
 * (slow at first). The idol window is holdS plus the ease-in time from
 * full travel down to the idol: about 4.60 s, still enough for the sprint
 * push. The door travel is 1.5–2.5 s. A closing door reverses if Korrath is in it.
 */

import { MOVEMENT } from '../config/movement.js';

export const TIDE_GATE = {
  travelM: 3.5,
  /** Each ratchet turn. The last partial rise ends in the top clunk. */
  turnM: 0.9,
  raiseS: 3,
  /** Ease-in sink from the height where the sink started, down to closed. */
  sinkS: 4,
  /** Pause at full height after a release from the top, before the sink. */
  holdS: 1.5,
  idolHeightM: 1.4,
  /** Room-side shove while the slab is actually below head height. */
  sinkPush: true,
};

export const PATH_DOOR = {
  id: 'arena-exit',
  /** Door slab travel after the lever clunk. Inside 1.5–2.5 s. */
  openS: 2,
  /** Stiff start, then it gives. */
  leverS: 0.6,
  travelM: 2.5,
  /** Camera hold for a non-tide door that is off screen. Tide Gate uses none. */
  holdS: 1.5,
  /** Wedge silence after the stone grind. */
  wedgeSilenceMs: 1000,
};

export const DOOR_KEYS = [
  [0, 0],
  [0.16, 0.05],
  [0.4, 0.42],
  [0.52, 0.48],
  [0.74, 0.8],
  [0.86, 0.86],
  [1, 1],
];

export function openingClears(bottomM, bodyHeight) {
  return bottomM + 1e-3 >= bodyHeight;
}

/**
 * Seconds of ease-in sink from `fromM` down to `toM`.
 * The clock starts when the sink starts, so this does not include `holdS`.
 */
export function sinkSeconds(fromM, toM, config = TIDE_GATE) {
  if (!(config.sinkS > 0) || !(fromM > 0)) return Infinity;
  if (toM >= fromM) return 0;
  const ratio = Math.min(1, Math.max(0, 1 - toM / fromM));
  return Math.sqrt(ratio) * config.sinkS;
}

/**
 * Seconds after a release from the top until the slab crosses the idol.
 * Hold at full height, then the ease-in. The sprint push still fits.
 */
export function idolWindowS(config = TIDE_GATE) {
  return (config.holdS ?? 0) + sinkSeconds(config.travelM, config.idolHeightM, config);
}

/** Seconds after a top release until the slab drops to stand height. */
export function standClearS(standHeight, config = TIDE_GATE) {
  return (config.holdS ?? 0) + sinkSeconds(config.travelM, standHeight, config);
}

export function createTideGate() {
  return {
    height: 0,
    mode: 'down',
    clicks: 0,
    wedged: false,
    /** Height the current sink started from. */
    sinkFrom: 0,
    /** Seconds already spent on the ease-in sink. */
    sinkT: 0,
    /** Seconds already spent holding at the top. */
    holdT: 0,
  };
}

/** Ease-in. 0 at the start of a sink, 1 at the end. Slow, then faster. */
export function sinkEase(u) {
  const t = Math.min(1, Math.max(0, u));
  return t * t;
}

/** Height along an ease-in sink that started at `fromM`. */
export function heightOnSink(fromM, sinkT, config = TIDE_GATE) {
  const span = config.sinkS > 0 ? config.sinkS : 1;
  const u = Math.min(1, Math.max(0, sinkT / span));
  return Math.max(0, fromM * (1 - sinkEase(u)));
}

function noteClicks(state, events, config) {
  const turns = Math.floor(state.height / config.turnM + 1e-4);
  if (turns > state.clicks) {
    for (let n = state.clicks + 1; n <= turns; n += 1) {
      events.push({ type: 'click', turn: n });
    }
  }
  state.clicks = turns;
}

/**
 * @param {ReturnType<typeof createTideGate>} state
 * @param {number} dtS
 * @param {{ cranking?: boolean, seat?: boolean, obstructY?: number | null, config?: typeof TIDE_GATE }} [input]
 */
export function stepTideGate(state, dtS, input = {}) {
  const config = input.config ?? TIDE_GATE;
  const events = [];
  const dt = Math.max(0, dtS);
  if (state.wedged) {
    state.height = config.idolHeightM;
    state.mode = 'wedged';
    return events;
  }

  if (input.cranking) {
    const prev = state.height;
    if (state.mode !== 'raising') {
      state.mode = 'raising';
      events.push({ type: 'crankStart' });
    }
    let progress = Math.sqrt(Math.max(0, prev / config.travelM));
    progress = Math.min(1, progress + dt / config.raiseS);
    state.height = config.travelM * progress * progress;
    if (progress >= 1 && prev < config.travelM - 0.001) {
      state.height = config.travelM;
      events.push({ type: 'clunk' });
    }
    noteClicks(state, events, config);
    return events;
  }

  if (state.height > 0) {
    let sinkDt = dt;
    if (state.mode === 'raising' || state.mode === 'down') {
      events.push({ type: 'release' });
      const atTop = state.height >= config.travelM - 0.02;
      if (atTop && (config.holdS ?? 0) > 0) {
        state.mode = 'holding';
        state.holdT = 0;
        state.height = config.travelM;
      } else {
        state.mode = 'sinking';
        state.sinkFrom = state.height;
        state.sinkT = 0;
      }
    }
    if (state.mode === 'holding') {
      state.holdT += dt;
      state.height = config.travelM;
      if (state.holdT < config.holdS) {
        noteClicks(state, events, config);
        return events;
      }
      sinkDt = state.holdT - config.holdS;
      state.mode = 'sinking';
      state.sinkFrom = state.height;
      state.sinkT = 0;
    }
    if (state.mode === 'sinking') {
      state.sinkT += sinkDt;
      let next = heightOnSink(state.sinkFrom, state.sinkT, config);
      const obstruct = input.obstructY;
      let held = false;
      if (obstruct != null && next < obstruct && obstruct < state.height + 1e-4) {
        next = obstruct;
        held = true;
        const ratio = state.sinkFrom > 0 ? Math.max(0, 1 - obstruct / state.sinkFrom) : 1;
        state.sinkT = Math.sqrt(ratio) * config.sinkS;
        events.push({ type: 'hold' });
      }
      if (!held && input.seat && state.height > config.idolHeightM - 0.001 && next <= config.idolHeightM) {
        next = config.idolHeightM;
        state.wedged = true;
        state.mode = 'wedged';
        events.push({ type: 'wedge' });
      }
      state.height = state.wedged ? config.idolHeightM : Math.max(0, next);
      if (!state.wedged && state.height <= 0) {
        state.height = 0;
        state.mode = 'down';
        events.push({ type: 'slam' });
      }
    }
    noteClicks(state, events, config);
  }
  return events;
}

export function createPathDoor() {
  return {
    phase: 'shut',
    leverU: 0,
    u: 0,
    open: 0,
  };
}

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

/** Monotone open curve: eased ends and two slower patches. u=1 maps to 1. */
export function doorOpenCurve(u, keys = DOOR_KEYS) {
  const t = clamp01(u);
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i += 1;
  const a = keys[i];
  const b = keys[i + 1];
  const span = b[0] - a[0] || 1;
  const f = (t - a[0]) / span;
  return a[1] + (b[1] - a[1]) * f;
}

export function doorClearance(open, config = PATH_DOOR) {
  return open * config.travelM;
}

/**
 * @param {ReturnType<typeof createPathDoor>} state
 * @param {number} dtS
 * @param {{ pull?: boolean, close?: boolean, playerInside?: boolean, config?: typeof PATH_DOOR }} [input]
 */
export function stepPathDoor(state, dtS, input = {}) {
  const config = input.config ?? PATH_DOOR;
  const events = [];
  const dt = Math.max(0, dtS);
  if (input.pull && (state.phase === 'shut' || state.phase === 'closing')) {
    if (state.phase === 'shut') {
      state.phase = 'lever';
      events.push({ type: 'lever' });
    } else {
      state.phase = 'opening';
      events.push({ type: 'reverse' });
    }
  }
  if (state.phase === 'open' && input.close) {
    state.phase = 'closing';
  }
  if (state.phase === 'closing' && input.playerInside) {
    state.phase = 'opening';
    events.push({ type: 'reverse' });
  }

  if (state.phase === 'lever') {
    state.leverU = Math.min(1, state.leverU + dt / config.leverS);
    if (state.leverU >= 1) {
      state.phase = 'opening';
      events.push({ type: 'clunk' });
    }
  } else if (state.phase === 'opening') {
    const prev = state.u;
    state.u = Math.min(1, state.u + dt / config.openS);
    if (prev < 1 && state.u >= 1) events.push({ type: 'open' });
  } else if (state.phase === 'closing') {
    state.u = Math.max(0, state.u - dt / config.openS);
    if (state.u <= 0) {
      state.u = 0;
      state.phase = 'shut';
      state.leverU = 0;
      events.push({ type: 'shut' });
    }
  }
  state.open = state.phase === 'lever' || state.phase === 'shut' ? 0 : doorOpenCurve(state.u);
  return events;
}

export function doorPassable(state, bodyHeight = MOVEMENT.standHeight, config = PATH_DOOR) {
  return openingClears(doorClearance(state.open, config), bodyHeight);
}

/** Non-tide doors only. Skipped while enemies are in a fight, and when the door is on screen. */
export function shouldHoldDoor({ offscreen, enemiesEngaged }) {
  return offscreen === true && enemiesEngaged !== true;
}
