import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  SHOP,
  createWallet,
  startingOrbsFromQuery,
  totalRedOrbs,
} from '../src/config/economy.js';
import {
  applyPourStep,
  brazierLines,
  fillTimeMs,
  fillTimeSeconds,
  formatBrazier,
  moteCount,
  progressForSouls,
  stepHold,
  streamFromGauge,
} from '../src/core/pour.js';
import { loadRapier } from '../src/physics/world.js';
import { createRoute } from '../src/scenes/route.js';

const dialogue = JSON.parse(readFileSync(new URL('../public/data/dialogue.json', import.meta.url), 'utf8'));

describe('brazier strings', () => {
  it('uses the section 7 lines, including the updated pour copy', () => {
    expect(dialogue.brazier_prompt).toBe('F: Feed the Glaive');
    expect(dialogue.brazier_title).toBe("Watcher's Forge");
    expect(dialogue.brazier_tier2_name).toBe('Charge II');
    expect(dialogue.brazier_tier2_desc).toBe('The fire holds longer before it breaks loose.');
    expect(dialogue.brazier_tier3_name).toBe('Charge III');
    expect(dialogue.brazier_tier3_desc).toBe('The blade takes everything you give it.');
    expect(dialogue.brazier_light5_name).toBe('Fifth Cut');
    expect(dialogue.brazier_light5_desc).toBe('One more strike before the fire lets you breathe.');
    expect(dialogue.brazier_wrath_name).toBe('Cheaper Wrath');
    expect(dialogue.brazier_wrath_desc).toBe('Ember Wrath asks less of you.');
    expect(dialogue.brazier_hp_name).toBe('Tempered Flesh');
    expect(dialogue.brazier_hp_desc).toBe('+25 HP. The fire scars you harder.');
    expect(dialogue.brazier_hold).toBe('Hold F to feed');
    expect(dialogue.brazier_takeback).toBe('Hold Q to take back');
    expect(dialogue.brazier_partial).toBe('(given) / (cost) souls given');
    expect(dialogue.brazier_locked).toBe('Needs Charge II');
    expect(dialogue.brazier_buy).toBe('Feed (cost) souls');
    expect(dialogue.brazier_short).toBe('Not enough souls.');
    expect(dialogue.brazier_owned).toBe('Already burning.');
    expect(dialogue.brazier_leave).toBe('Step away');
    expect(dialogue.brazier_bought).toBe("...It's hungrier.");
    expect(dialogue.orb_hud_label).toBe('Souls');
    expect(dialogue.urn_break).toBe("Dagon's offerings. Not anymore.");
    expect(formatBrazier(dialogue.brazier_partial, { given: 175, cost: 350 })).toBe('175 / 350 souls given');
    expect(formatBrazier(dialogue.brazier_buy, { cost: 250 })).toBe('Feed 250 souls');
  });
});

describe('fill time', () => {
  it('clamps cost / 170 between 1.2 s and 2.0 s', () => {
    expect(fillTimeSeconds(250)).toBeCloseTo(250 / 170, 8);
    expect(fillTimeSeconds(300)).toBeCloseTo(300 / 170, 8);
    expect(fillTimeSeconds(100)).toBe(1.2);
    expect(fillTimeSeconds(204)).toBeCloseTo(1.2, 8);
    expect(fillTimeSeconds(350)).toBe(2);
    expect(fillTimeSeconds(400)).toBe(2);
    expect(fillTimeSeconds(340)).toBe(2);
  });

  it('eases in, so the first half of the hold pours a quarter of the cost', () => {
    const cost = 250;
    const half = stepHold({
      cost,
      poured: 0,
      progress: 0,
      wallet: 1000,
      direction: 1,
      dtMs: fillTimeMs(cost) / 2,
    });
    expect(half.poured).toBe(62);
    expect(half.done).toBe(false);
    const rest = stepHold({
      cost,
      poured: half.poured,
      progress: half.progress,
      wallet: half.wallet,
      direction: 1,
      dtMs: fillTimeMs(cost) / 2,
    });
    expect(rest.done).toBe(true);
    expect(rest.poured).toBe(cost);
    expect(rest.wallet).toBe(750);
  });
});

describe('soul pour', () => {
  it('reads ?orbs=1200 and buying Charge II leaves 950', () => {
    expect(startingOrbsFromQuery('1200')).toBe(1200);
    expect(startingOrbsFromQuery('0')).toBe(0);
    expect(totalRedOrbs()).toBe(1200);
    const wallet = createWallet(startingOrbsFromQuery('1200'));
    let progress = 0;
    let guard = 0;
    while (!wallet.owns('charge2') && guard < 400) {
      const step = applyPourStep(wallet, 'charge2', progress, 1, 16);
      progress = step.progress;
      guard += 1;
    }
    expect(wallet.owns('charge2')).toBe(true);
    expect(wallet.orbs()).toBe(950);
    expect(wallet.poured('charge2')).toBe(0);
    expect(wallet.chargeTier()).toBe(2);
    expect(SHOP).toHaveLength(5);
  });

  it('keeps Charge III locked until Charge II is owned', () => {
    const wallet = createWallet(1200);
    const blocked = applyPourStep(wallet, 'charge3', 0, 1, fillTimeMs(350));
    expect(blocked.blocked).toBe(true);
    expect(blocked.moved).toBe(0);
    expect(wallet.orbs()).toBe(1200);
    expect(wallet.poured('charge3')).toBe(0);
    expect(wallet.owns('charge3')).toBe(false);
    const lines = brazierLines({
      locked: true,
      cost: 350,
      lockedText: dialogue.brazier_locked,
      ownedText: dialogue.brazier_owned,
      buyText: dialogue.brazier_buy,
    });
    expect(lines.status).toBe('Needs Charge II');
  });

  it('does nothing with an empty purse and stops early when Souls run out', () => {
    const empty = createWallet(0);
    const idle = applyPourStep(empty, 'charge2', 0, 1, 1000);
    expect(idle.idle).toBe(true);
    expect(idle.starved).toBe(false);
    expect(empty.orbs()).toBe(0);
    expect(empty.poured('charge2')).toBe(0);

    const short = createWallet(100);
    const stopped = applyPourStep(short, 'charge2', 0, 1, fillTimeMs(250));
    expect(stopped.starved).toBe(true);
    expect(stopped.done).toBe(false);
    expect(short.orbs()).toBe(0);
    expect(short.poured('charge2')).toBe(100);
    expect(short.owns('charge2')).toBe(false);
  });

  it('refunds exactly the poured Souls and will not refund a finished upgrade', () => {
    const wallet = createWallet(800);
    let progress = 0;
    for (const dt of [37, 120, 88, 41, 260]) {
      const step = applyPourStep(wallet, 'charge2', progress, 1, dt);
      progress = step.progress;
    }
    const given = wallet.poured('charge2');
    expect(given).toBeGreaterThan(0);
    expect(wallet.orbs() + given).toBe(800);
    progress = progressForSouls(250, given);
    let guard = 0;
    while (wallet.poured('charge2') > 0 && guard < 40) {
      const back = applyPourStep(wallet, 'charge2', progress, -1, 50);
      progress = back.progress;
      guard += 1;
    }
    expect(wallet.poured('charge2')).toBe(0);
    expect(wallet.orbs()).toBe(800);

    applyPourStep(wallet, 'charge2', 0, 1, fillTimeMs(250));
    expect(wallet.owns('charge2')).toBe(true);
    const spent = wallet.orbs();
    const refund = applyPourStep(wallet, 'charge2', 1, -1, fillTimeMs(250));
    expect(refund.blocked).toBe(true);
    expect(wallet.orbs()).toBe(spent);
    expect(wallet.owns('charge2')).toBe(true);
  });

  it('uses 8 motes on Low and runs a refund stream back toward the counter', () => {
    expect(moteCount('low')).toBe(8);
    expect(moteCount('high')).toBe(16);
    expect(moteCount('medium')).toBe(16);
    expect(streamFromGauge(-1)).toBe(true);
    expect(streamFromGauge(1)).toBe(false);
  });
});

describe('partial pours survive the menu and death', () => {
  it('keeps a half-poured Charge III after close, reopen, and death', async () => {
    const R = await loadRapier();
    const route = createRoute(R, { startingOrbs: startingOrbsFromQuery('1200') });
    const bought = route.pour('charge2', 0, 1, fillTimeMs(250));
    expect(bought.done).toBe(true);
    expect(route.orbs()).toBe(950);

    const halfMs = Math.sqrt(0.5) * fillTimeMs(350);
    const half = route.pour('charge3', 0, 1, halfMs);
    expect(half.blocked).toBe(false);
    const given = route.shopState().poured.charge3;
    expect(given).toBe(175);
    expect(route.orbs()).toBe(950 - 175);

    route.openShop('B1');
    route.closeShop();
    expect(route.shopId).toBeNull();
    expect(route.shopState().poured.charge3).toBe(175);
    route.openShop('B2');
    expect(route.shopState().poured.charge3).toBe(given);
    expect(route.orbs()).toBe(950 - given);

    route.restoreState(route.captureState());
    expect(route.shopState().poured.charge3).toBe(given);
    expect(route.orbs()).toBe(950 - given);
    expect(route.shopState().owned).toContain('charge2');
    expect(route.shopState().owned).not.toContain('charge3');

    const orbs = route.orbs();
    let progress = half.progress;
    let guard = 0;
    while ((route.shopState().poured.charge3 ?? 0) > 0 && guard < 6) {
      const back = route.pour('charge3', progress, -1, fillTimeMs(350));
      progress = back.progress;
      guard += 1;
    }
    expect(route.shopState().poured.charge3 ?? 0).toBe(0);
    expect(route.orbs()).toBe(orbs + given);
    route.dispose();
  }, 20000);
});
