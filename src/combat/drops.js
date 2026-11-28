/**
 * Health and MP pickups left on the ground. Red souls are granted to the
 * wallet immediately (they fly into the Glaive). Values are the spec's.
 */

import { VITALS } from '../config/damage.js';

export function createPickups() {
  const items = [];
  let seq = 0;

  return {
    spawn(origin, spec) {
      if (spec?.health) {
        items.push({
          id: `health-${seq}`,
          kind: 'health',
          x: origin.x - 0.38,
          y: 0.55,
          z: origin.z + 0.1,
          value: VITALS.healthOrb,
        });
        seq += 1;
      }
      if (spec?.mp) {
        items.push({
          id: `mp-${seq}`,
          kind: 'mp',
          x: origin.x + 0.38,
          y: 0.55,
          z: origin.z + 0.1,
          value: VITALS.mpOrb,
        });
        seq += 1;
      }
    },
    collect(position, radius = 1.15) {
      const got = [];
      for (let i = items.length - 1; i >= 0; i -= 1) {
        const item = items[i];
        if (Math.hypot(item.x - position.x, item.z - position.z) <= radius) {
          got.push(items.splice(i, 1)[0]);
        }
      }
      return got;
    },
    list() { return items; },
  };
}
