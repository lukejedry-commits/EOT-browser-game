/**
 * Red-orb economy for the two braziers. Every red-orb source is listed here
 * so the slice total can be checked exactly.
 *
 * Arena before B1: 10 Priests, 2 Guards, 2 Diviners, and a 50 burst.
 * Between the braziers: the crank's first wave, the gate-solved burst, and
 * the main-path urns. Optional urns sit off that path.
 * Priests that respawn at the crank, and priests the boss summons, drop
 * health and MP only. A normal Drowned Priest kill drops 25 red souls and
 * also one health orb and one MP orb.
 */

export const ORB_COLORS = {
  soul: 0xff4a1a,
  health: 0x9ccf3a,
  mp: 0x6a6cff,
};

export const DROP_VALUES = {
  priest: 25,
  guard: 60,
  diviner: 40,
};

export const ARENA_CLEAR = {
  priests: 10,
  guards: 2,
  diviners: 2,
  burst: 50,
};

/** First crank turn: 3 Drowned Priests and 1 Diviner. */
export const CRANK_FIRST_WAVE = {
  priests: 3,
  diviners: 1,
};

export const GATE_SOLVED_BURST = 200;

export const MAIN_URNS = [
  { id: 'lip', value: 60, x: 1.2, y: 0.42, z: 36.7 },
  { id: 'gate-mouth', value: 50, x: 6.2, y: 1.45, z: 64.6 },
  { id: 'crawl-exit', value: 60, x: 0.4, y: 0.42, z: 82.7 },
  { id: 'b2-side', value: 65, x: -2.5, y: 0.42, z: 84.2 },
];

export const OPTIONAL_URNS = [
  { id: 'A', value: 50, x: 9.15, y: 2.42, z: 78.7 },
  { id: 'B', value: 50, x: 0.2, y: 0.38, z: 20.5 },
  { id: 'C', value: 50, x: -4, y: 0.42, z: 87.2 },
];

export const BRAZIERS = [
  { id: 'B1', x: 10.2, y: 0.55, z: 63.4, light: 'b1' },
  { id: 'B2', x: -4, y: 0.55, z: 84.2, light: 'b2' },
];

export const CORAL_WALL = { x: -4, y: 1.15, z: 85.7, w: 3.2, h: 2.3, d: 0.45 };

/** Screen groups. Display names come from dialogue.json, not from `name`. */
export const SHOP_GROUPS = [
  { id: 'glaive', label: 'Glaive' },
  { id: 'magic', label: 'Magic' },
  { id: 'body', label: 'Body' },
];

export const SHOP = [
  { id: 'charge2', group: 'glaive', gauge: 'glaive', nameId: 'brazier_tier2_name', descId: 'brazier_tier2_desc', name: 'Charge II', cost: 250, needs: null, pips: 2 },
  { id: 'charge3', group: 'glaive', gauge: 'glaive', nameId: 'brazier_tier3_name', descId: 'brazier_tier3_desc', name: 'Charge III', cost: 350, needs: 'charge2', pips: 3 },
  { id: 'light5', group: 'glaive', gauge: 'glaive', nameId: 'brazier_light5_name', descId: 'brazier_light5_desc', name: 'Fifth Cut', cost: 300, needs: null, pips: 1 },
  { id: 'wrath', group: 'magic', gauge: 'glaive', nameId: 'brazier_wrath_name', descId: 'brazier_wrath_desc', name: 'Cheaper Wrath', cost: 300, needs: null, pips: 1 },
  { id: 'hp', group: 'body', gauge: 'chest', nameId: 'brazier_hp_name', descId: 'brazier_hp_desc', name: 'Tempered Flesh', cost: 400, needs: null, pips: 1 },
];

export const BASE_HP = 100;
export const HP_BONUS = 25;
export const WRATH_MP = 60;
export const WRATH_MP_CHEAP = 45;
export const ORB_POOL = 30;

export function redOrbsForDrop(kind) {
  if (kind === 'priest-respawn' || kind === 'priest-summon') return 0;
  if (kind === 'priest') return DROP_VALUES.priest;
  if (kind === 'guard') return DROP_VALUES.guard;
  if (kind === 'diviner') return DROP_VALUES.diviner;
  return 0;
}

export function otherDropsFor(kind) {
  if (kind === 'priest-respawn' || kind === 'priest-summon') {
    return { health: 1, mp: 1, red: 0 };
  }
  if (kind === 'priest') {
    return { health: 1, mp: 1, red: redOrbsForDrop(kind) };
  }
  return { health: 0, mp: 0, red: redOrbsForDrop(kind) };
}

function waveValue(counts) {
  return (counts.priests ?? 0) * DROP_VALUES.priest
    + (counts.guards ?? 0) * DROP_VALUES.guard
    + (counts.diviners ?? 0) * DROP_VALUES.diviner;
}

export function redOrbSources() {
  const urns = [...MAIN_URNS, ...OPTIONAL_URNS].map((urn) => ({
    id: `urn-${urn.id}`,
    red: urn.value,
  }));
  return [
    { id: 'arena-priests', red: ARENA_CLEAR.priests * DROP_VALUES.priest },
    { id: 'arena-guards', red: ARENA_CLEAR.guards * DROP_VALUES.guard },
    { id: 'arena-diviners', red: ARENA_CLEAR.diviners * DROP_VALUES.diviner },
    { id: 'arena-burst', red: ARENA_CLEAR.burst },
    { id: 'crank-first-wave', red: waveValue(CRANK_FIRST_WAVE) },
    { id: 'gate-solved', red: GATE_SOLVED_BURST },
    ...urns,
    { id: 'priest-respawn', red: redOrbsForDrop('priest-respawn') },
    { id: 'priest-summon', red: redOrbsForDrop('priest-summon') },
  ];
}

export function totalRedOrbs(sources = redOrbSources()) {
  return sources.reduce((sum, source) => sum + source.red, 0);
}

/** `?orbs=` debug wallet. Non-positive or non-numeric values start at 0. */
export function startingOrbsFromQuery(raw) {
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

export function createWallet(startingOrbs = 0) {
  const owned = new Set();
  /** Souls already fed into an upgrade that is not finished yet. */
  const poured = new Map();
  let orbs = Math.max(0, startingOrbs | 0);

  function itemFor(id) {
    return SHOP.find((entry) => entry.id === id);
  }

  function pouredOf(id) {
    return poured.get(id) ?? 0;
  }

  function pouredObject() {
    const out = {};
    for (const [id, amount] of poured) {
      if (amount > 0) out[id] = amount;
    }
    return out;
  }

  return {
    orbs() { return orbs; },
    grant(amount) {
      orbs += Math.max(0, amount | 0);
      return orbs;
    },
    owns(id) { return owned.has(id); },
    poured(id) {
      return id == null ? pouredObject() : pouredOf(id);
    },
    chargeTier() {
      if (owned.has('charge3')) return 3;
      if (owned.has('charge2')) return 2;
      return 1;
    },
    lightCount() { return owned.has('light5') ? 5 : 4; },
    maxHp() { return BASE_HP + (owned.has('hp') ? HP_BONUS : 0); },
    wrathCost() { return owned.has('wrath') ? WRATH_MP_CHEAP : WRATH_MP; },
    canBuy(id) {
      const item = itemFor(id);
      if (!item || owned.has(id)) return false;
      if (item.needs && !owned.has(item.needs)) return false;
      return orbs >= item.cost;
    },
    buy(id) {
      if (!this.canBuy(id)) return false;
      if (pouredOf(id) > 0) return false;
      const item = itemFor(id);
      orbs -= item.cost;
      owned.add(id);
      return true;
    },
    /** Move free Souls into an unfinished upgrade. Returns the amount moved. */
    invest(id, amount) {
      const item = itemFor(id);
      const souls = amount | 0;
      if (!item || souls <= 0 || owned.has(id)) return 0;
      if (item.needs && !owned.has(item.needs)) return 0;
      const room = item.cost - pouredOf(id);
      const moved = Math.min(souls, orbs, Math.max(0, room));
      if (moved <= 0) return 0;
      orbs -= moved;
      poured.set(id, pouredOf(id) + moved);
      return moved;
    },
    /** Pull Souls back out of an unfinished upgrade. Finished buys stay spent. */
    withdraw(id, amount) {
      const souls = amount | 0;
      if (souls <= 0 || owned.has(id)) return 0;
      const moved = Math.min(souls, pouredOf(id));
      if (moved <= 0) return 0;
      const left = pouredOf(id) - moved;
      if (left <= 0) poured.delete(id);
      else poured.set(id, left);
      orbs += moved;
      return moved;
    },
    /** Own the upgrade once the poured Souls cover the cost. */
    finish(id) {
      const item = itemFor(id);
      if (!item || owned.has(id)) return false;
      if (item.needs && !owned.has(item.needs)) return false;
      if (pouredOf(id) < item.cost) return false;
      const extra = pouredOf(id) - item.cost;
      if (extra > 0) orbs += extra;
      poured.delete(id);
      owned.add(id);
      return true;
    },
    snapshot() {
      return { orbs, owned: [...owned], poured: pouredObject() };
    },
    restore(snapshot) {
      orbs = Math.max(0, snapshot?.orbs ?? 0);
      owned.clear();
      poured.clear();
      for (const id of snapshot?.owned ?? []) owned.add(id);
      const saved = snapshot?.poured ?? {};
      for (const id of Object.keys(saved)) {
        const amount = saved[id] | 0;
        if (amount > 0 && !owned.has(id)) poured.set(id, amount);
      }
    },
  };
}
