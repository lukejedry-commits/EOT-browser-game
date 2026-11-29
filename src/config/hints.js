/**
 * Contextual hint copy. Edit the strings here.
 * Zones that show a line live in src/scenes/level-data.js (`HINT_ZONES`)
 * and point at these ids. Trigger kinds: zone-enter, enemy-aggro(nth),
 * first-damage, first-vent, and conditional text (the coral wall).
 */

export const HINTS = {
  /** Event lines stay up this long, then fade. Zone lines stay while inside. */
  holdMs: 2500,
  fadeMs: 600,
  crouch: 'Tap Left Shift to Crouch',
  jump: 'Tap Space once to Jump, tap again to Double Jump',
  attack: 'Click Left Mouse to Attack',
  block: 'Hold Right Mouse to Block, tap it just before a hit to Parry',
  dodge: 'Left Shift + Space to Dodge Roll',
  heavy: 'Hold Left Shift to charge, press E to Heavy Attack',
  vent: 'Release the charge with E, or the embers burn out',
  brazier: 'Press F to Feed the Glaive',
  brazierMenu: 'Hold F to feed Souls, hold Q to take back an unfinished pour',
  crank: 'Hold F to turn the crank',
  coralLocked: 'This coral is too strong. Come back with Charge III',
  coralOpen: 'A full Charge III heavy can break coral',
};

export function hintText(id, chargeTier = 1) {
  if (id === 'coral') return chargeTier >= 3 ? HINTS.coralOpen : HINTS.coralLocked;
  return HINTS[id] ?? '';
}

/**
 * Session hint queue.
 * Shows once per id. Fades when a zone is left. Event lines hold, then fade,
 * so a queued follow-up (the block line after the first attack line) can play.
 * Nothing is drawn while `blocked` (dialogue, QTE, story camera, brazier menu).
 */
export function createHintDirector({ enabled = true } = {}) {
  const seen = new Set();
  const queue = [];
  const aggroPriests = new Set();
  let current = null;

  function enqueue(id, text, kind) {
    if (!enabled || !text || seen.has(id)) return;
    seen.add(id);
    queue.push({ id, text, kind });
  }

  function startNext() {
    current = queue.shift() ?? null;
    if (!current) return;
    current.age = 0;
    current.fade = 0;
    current.fading = false;
  }

  return {
    step(dtMs, ctx = {}) {
      if (!enabled) return { text: '', opacity: 0, queued: 0 };
      const dt = Math.max(0, dtMs);
      for (const id of ctx.aggroIds ?? []) {
        if (!id || aggroPriests.has(id)) continue;
        aggroPriests.add(id);
        const n = aggroPriests.size;
        if (n === 1) {
          enqueue('aggro-1', HINTS.attack, 'event');
          enqueue('aggro-1-block', HINTS.block, 'event');
        } else if (n === 2) {
          enqueue('aggro-2', HINTS.heavy, 'event');
        }
      }
      if (ctx.damaged) enqueue('damage', HINTS.dodge, 'event');
      if (ctx.vented) enqueue('vent', HINTS.vent, 'event');
      if (ctx.zone) {
        enqueue(ctx.zone.id, hintText(ctx.zone.hint, ctx.chargeTier), 'zone');
      }

      if (!current) startNext();
      if (!current) return { text: '', opacity: 0, queued: 0 };

      if (ctx.blocked) {
        return { text: '', opacity: 0, queued: queue.length, held: current.text };
      }

      const leftZone = current.kind === 'zone' && ctx.zone?.id !== current.id;
      if (leftZone) current.fading = true;
      if (current.kind === 'event' && !current.fading) {
        current.age += dt;
        if (current.age >= HINTS.holdMs) current.fading = true;
      }
      if (!current.fading) {
        return { text: current.text, opacity: 1, queued: queue.length };
      }
      current.fade += dt;
      const opacity = Math.max(0, 1 - current.fade / HINTS.fadeMs);
      if (opacity <= 0) {
        current = null;
        startNext();
        if (!current) return { text: '', opacity: 0, queued: 0 };
        return { text: current.text, opacity: 1, queued: queue.length };
      }
      return { text: current.text, opacity, queued: queue.length };
    },
  };
}
