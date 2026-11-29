/**
 * Ground pickups. Red souls, health, and MP all go through the loot sim so a
 * drop cannot come to rest inside a static collider.
 */

export { LOOT, createLoot, createLoot as createPickups } from './loot.js';
