/**
 * Pure Soul-pour math for the brazier screen.
 * No DOM and no three.js. The wallet applies the integer soul deltas.
 *
 * Fill time = clamp(cost / 170, 1.2, 2.0) seconds.
 * Ease-in is u², so the pour starts slow and speeds up.
 * The same curve runs backward for a refund, which is what makes the
 * returned amount exact: progress falls to 0 and every invested soul
 * is added back.
 */

import { SHOP } from '../config/economy.js';

export const FILL_DIVISOR = 170;
export const FILL_MIN_S = 1.2;
export const FILL_MAX_S = 2.0;
export const MOTE_LOW = 8;
export const MOTE_FULL = 16;

export function fillTimeSeconds(cost) {
  const value = Number(cost);
  if (!(value > 0)) return FILL_MIN_S;
  return Math.min(FILL_MAX_S, Math.max(FILL_MIN_S, value / FILL_DIVISOR));
}

export function fillTimeMs(cost) {
  return fillTimeSeconds(cost) * 1000;
}

/** Ease-in. 0 at the start of a pour, 1 when the gauge is full. */
export function easeIn(u) {
  const t = Math.min(1, Math.max(0, Number(u) || 0));
  return t * t;
}

export function progressForSouls(cost, souls) {
  const price = cost | 0;
  const given = souls | 0;
  if (price <= 0 || given <= 0) return 0;
  if (given >= price) return 1;
  return Math.sqrt(given / price);
}

export function soulsAtProgress(cost, u) {
  const price = cost | 0;
  if (price <= 0 || !(u > 0)) return 0;
  if (u >= 1) return price;
  const raw = easeIn(u) * price;
  const nearest = Math.round(raw);
  const souls = Math.abs(raw - nearest) < 1e-4 ? nearest : Math.floor(raw + 1e-9);
  return Math.min(price - 1, Math.max(0, souls));
}

export function moteCount(quality) {
  return quality === 'low' ? MOTE_LOW : MOTE_FULL;
}

/** Refund plays the mote stream from the gauge back toward the Souls counter. */
export function streamFromGauge(direction) {
  return direction < 0;
}

export function formatBrazier(template, vars = {}) {
  return String(template)
    .replaceAll('(given)', String(vars.given ?? 0))
    .replaceAll('(cost)', String(vars.cost ?? 0));
}

export function brazierLines({
  locked = false,
  owned = false,
  poured = 0,
  cost = 0,
  starved = false,
  lockedText = '',
  ownedText = '',
  shortText = '',
  partialText = '',
  buyText = '',
  holdText = '',
  takebackText = '',
  leaveText = '',
} = {}) {
  const given = Math.max(0, poured | 0);
  const price = Math.max(0, cost | 0);
  let status;
  if (locked) status = lockedText;
  else if (owned) status = ownedText;
  else if (starved) status = shortText;
  else if (given > 0) status = formatBrazier(partialText, { given, cost: price });
  else status = formatBrazier(buyText, { cost: price });
  return {
    status,
    partial: !owned && !locked && given > 0
      ? formatBrazier(partialText, { given, cost: price })
      : '',
    hold: holdText,
    takeback: takebackText,
    leave: leaveText,
  };
}

export function fillFraction(poured, cost, owned) {
  if (owned) return 1;
  const price = cost | 0;
  if (price <= 0) return 0;
  return Math.min(1, Math.max(0, (poured | 0) / price));
}

function idleResult(poured, progress, wallet, extra = {}) {
  return {
    poured,
    progress,
    wallet,
    moved: 0,
    done: false,
    starved: false,
    idle: true,
    blocked: false,
    buckets: 0,
    ...extra,
  };
}

/**
 * Advance one pour (+1) or refund (-1) by dtMs.
 * `progress` is the ease parameter carried across frames of one hold.
 * Souls are integers. `wallet` is the free Souls count.
 */
export function stepHold({
  cost,
  poured = 0,
  progress = 0,
  wallet = 0,
  direction = 0,
  dtMs = 0,
  locked = false,
  owned = false,
} = {}) {
  const price = Math.max(0, cost | 0);
  const given = Math.max(0, poured | 0);
  const purse = Math.max(0, wallet | 0);
  const way = direction < 0 ? -1 : direction > 0 ? 1 : 0;
  const cursor = Number.isFinite(progress) ? progress : progressForSouls(price, given);

  if (locked || (owned && way > 0) || (owned && way < 0)) {
    return idleResult(given, cursor, purse, { blocked: true });
  }
  const dt = Number(dtMs);
  if (way === 0 || !(dt > 0) || price <= 0) {
    return idleResult(given, cursor, purse);
  }
  if (way > 0 && purse <= 0) {
    if (given <= 0) return idleResult(0, 0, 0);
    return idleResult(given, cursor, 0, { starved: true });
  }
  if (way < 0 && given <= 0) {
    return idleResult(0, 0, purse);
  }

  const duration = fillTimeMs(price);
  let nextProgress = Math.min(1, Math.max(0, cursor + way * (dt / duration)));
  let next = soulsAtProgress(price, nextProgress);
  if (way > 0 && next < given) next = given;
  if (way < 0 && next > given) next = given;

  let starved = false;
  if (way > 0) {
    const cap = given + purse;
    if (next > cap) {
      next = cap;
      nextProgress = progressForSouls(price, next);
      starved = next < price;
    }
  }

  const moved = Math.abs(next - given);
  const done = way > 0 && next >= price;
  return {
    poured: done ? price : next,
    progress: done ? 1 : nextProgress,
    wallet: way > 0 ? purse - (done ? price - given : moved) : purse + moved,
    moved: done ? price - given : moved,
    done,
    starved,
    idle: false,
    blocked: false,
    buckets: Math.floor((done ? price : next) / 10) - Math.floor(given / 10),
  };
}

/**
 * Apply one pure step to a wallet. Returns the step result after the
 * wallet has moved, so the counter and the gauge share one soul count.
 */
export function applyPourStep(wallet, id, progress, direction, dtMs) {
  const item = SHOP.find((entry) => entry.id === id);
  if (!item) {
    return idleResult(0, 0, wallet.orbs(), { blocked: true });
  }
  const before = wallet.poured(id);
  const result = stepHold({
    cost: item.cost,
    poured: before,
    progress: Number.isFinite(progress) ? progress : progressForSouls(item.cost, before),
    wallet: wallet.orbs(),
    direction,
    dtMs,
    locked: Boolean(item.needs) && !wallet.owns(item.needs),
    owned: wallet.owns(id),
  });
  if (result.moved > 0 && !result.blocked) {
    const applied = direction < 0
      ? wallet.withdraw(id, result.moved)
      : wallet.invest(id, result.moved);
    if (applied !== result.moved) {
      result.moved = applied;
      result.poured = wallet.poured(id);
      result.wallet = wallet.orbs();
      result.done = false;
    }
  }
  if (result.done && !wallet.owns(id)) {
    const finished = wallet.finish(id);
    result.done = finished;
    if (!finished) result.poured = wallet.poured(id);
  }
  result.wallet = wallet.orbs();
  result.poured = wallet.owns(id) ? item.cost : wallet.poured(id);
  return result;
}
