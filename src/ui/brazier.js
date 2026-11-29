import { SHOP, SHOP_GROUPS } from '../config/economy.js';
import {
  brazierLines,
  fillFraction,
  moteCount,
  progressForSouls,
  streamFromGauge,
} from '../core/pour.js';
import { drawGauge, drawStream, spawnBurst, stepBurst } from './gauge.js';
import { createPourAudio } from './pour-audio.js';

const TAP_MS = 200;
const FLASH_S = 0.4;

const ICON = {
  glaive: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5 16 16h-8Z" fill="#ff7a1a"/><path d="M5 16.5h14v2H5z" fill="#e6e0d8"/><path d="M11 18.5h2V23h-2z" fill="#b7aea4"/></svg>',
  wrath: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1.2 3.2.2 4.6 1.8 7 1.6 2.4 2.2 4 1 6.2-1.4 2.6-5.6 3.2-7.6.8-1.8-2.2-.8-4.8 1-6.6 1.2-1.2.6-3.2.8-7.4.8 2.4 1.6 3.4 3 0Z" fill="#ff5a1a"/></svg>',
  body: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h8l1 3-1 9H8L7 9Z" fill="none" stroke="#ff7a1a" stroke-width="1.6"/><circle cx="5.5" cy="13" r="2" fill="none" stroke="#efe7de" stroke-width="1.4"/></svg>',
  chain: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="12" r="3.1" fill="none" stroke="#b7aea4" stroke-width="1.7"/><circle cx="14.5" cy="12" r="3.1" fill="none" stroke="#b7aea4" stroke-width="1.7"/><path d="M10 12h2" stroke="#b7aea4" stroke-width="1.7"/></svg>',
};

function pipMarkup(count, lit) {
  let html = '';
  for (let i = 0; i < count; i += 1) html += `<i class="${i < lit ? 'on' : ''}"></i>`;
  return html;
}

function litPips(item, state) {
  if (item.id === 'charge2') return state.tier >= 2 ? 2 : 1;
  if (item.id === 'charge3') return state.tier >= 3 ? 3 : state.tier === 2 ? 2 : 1;
  return state.owned.includes(item.id) ? 1 : 0;
}

function fitCanvas(canvas, cssW, cssH) {
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const width = Math.max(1, cssW);
  const height = Math.max(1, cssH);
  const bw = Math.max(1, Math.round(width * dpr));
  const bh = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}

export function createBrazierMenu(root, hooks) {
  const audio = createPourAudio();
  const panel = document.createElement('section');
  panel.id = 'brazier';
  panel.hidden = true;
  panel.innerHTML = `
    <div class="forge">
      <header class="forge-head">
        <h2 data-title></h2>
        <p class="souls" data-souls>
          <span data-soul-label></span>
          <strong data-soul-count>0</strong>
        </p>
      </header>
      <div class="columns">
        <div class="list" data-list></div>
        <div class="detail">
          <h3 data-name></h3>
          <div data-pips class="pips big"></div>
          <p data-desc></p>
          <p data-partial class="partial"></p>
          <p data-status></p>
          <p data-bark class="bark"></p>
          <div class="gauge" data-gauge>
            <canvas data-blade></canvas>
          </div>
        </div>
      </div>
      <footer class="hints">
        <span data-hold></span>
        <span data-takeback></span>
        <span data-leave></span>
      </footer>
      <canvas class="motes" data-motes></canvas>
    </div>
  `;
  root.append(panel);

  const titleEl = panel.querySelector('[data-title]');
  const labelEl = panel.querySelector('[data-soul-label]');
  const countEl = panel.querySelector('[data-soul-count]');
  const soulsEl = panel.querySelector('[data-souls]');
  const listEl = panel.querySelector('[data-list]');
  const nameEl = panel.querySelector('[data-name]');
  const pipsEl = panel.querySelector('[data-pips]');
  const descEl = panel.querySelector('[data-desc]');
  const partialEl = panel.querySelector('[data-partial]');
  const statusEl = panel.querySelector('[data-status]');
  const barkEl = panel.querySelector('[data-bark]');
  const gaugeEl = panel.querySelector('[data-gauge]');
  const blade = panel.querySelector('[data-blade]');
  const motes = panel.querySelector('[data-motes]');
  const forge = panel.querySelector('.forge');
  const holdEl = panel.querySelector('[data-hold]');
  const takeEl = panel.querySelector('[data-takeback]');
  const leaveEl = panel.querySelector('[data-leave]');

  let open = false;
  let raf = 0;
  let last = 0;
  let clock = 0;
  let selected = 0;
  let gesture = null;
  let progress = 0;
  let pointerId = null;
  let fDownAt = 0;
  let fArmed = false;
  let ignoreF = false;
  let starvedLatch = false;
  let flash = 0;
  let shudder = 0;
  let burst = [];
  let bought = '';
  let listKey = '';

  function itemNow() {
    return SHOP[selected] ?? SHOP[0];
  }

  function begin(kind) {
    const state = hooks.getState?.();
    const item = itemNow();
    if (!state || !item) return;
    const owned = state.owned.includes(item.id);
    const locked = Boolean(item.needs && !state.owned.includes(item.needs));
    const given = state.poured?.[item.id] ?? 0;
    if (kind === 'pour' && (owned || locked)) return;
    if (kind === 'refund' && (owned || given <= 0)) return;
    if (gesture === kind) return;
    gesture = kind;
    progress = progressForSouls(item.cost, given);
    if (kind === 'pour') starvedLatch = false;
  }

  function move(delta) {
    gesture = null;
    fArmed = false;
    pointerId = null;
    bought = '';
    starvedLatch = false;
    selected = (selected + delta + SHOP.length) % SHOP.length;
    listKey = '';
  }

  function onKeyDown(event) {
    if (!open || event.repeat) return;
    if (event.code === 'Escape') {
      event.preventDefault();
      hooks.onClose();
      return;
    }
    if (event.code === 'KeyW' || event.code === 'ArrowUp') {
      event.preventDefault();
      move(-1);
      return;
    }
    if (event.code === 'KeyS' || event.code === 'ArrowDown') {
      event.preventDefault();
      move(1);
      return;
    }
    if (event.code === 'KeyF') {
      event.preventDefault();
      if (ignoreF) return;
      fDownAt = performance.now();
      fArmed = true;
    }
    if (event.code === 'KeyQ') {
      event.preventDefault();
      begin('refund');
    }
  }

  function onKeyUp(event) {
    if (!open) return;
    if (event.code === 'KeyF') {
      if (ignoreF) {
        ignoreF = false;
        fArmed = false;
        return;
      }
      const held = performance.now() - fDownAt;
      const pouring = gesture === 'pour' && pointerId == null;
      if (pouring) gesture = null;
      if (fArmed && held < TAP_MS && !pouring) hooks.onClose();
      fArmed = false;
    }
    if (event.code === 'KeyQ' && gesture === 'refund') gesture = null;
  }

  function onPointerDown(event) {
    if (!open) return;
    if (event.button != null && event.button !== 0) return;
    pointerId = event.pointerId;
    gaugeEl.setPointerCapture?.(event.pointerId);
    begin('pour');
    event.preventDefault();
  }

  function onPointerUp(event) {
    if (pointerId == null || event.pointerId !== pointerId) return;
    pointerId = null;
    if (gesture === 'pour') gesture = null;
  }

  gaugeEl.addEventListener('pointerdown', onPointerDown);
  gaugeEl.addEventListener('pointerup', onPointerUp);
  gaugeEl.addEventListener('pointercancel', onPointerUp);

  function renderList(state) {
    listEl.replaceChildren();
    for (const group of SHOP_GROUPS) {
      const head = document.createElement('p');
      head.className = 'group';
      head.textContent = group.label;
      listEl.append(head);
      for (const item of SHOP) {
        if (item.group !== group.id) continue;
        const index = SHOP.indexOf(item);
        const locked = Boolean(item.needs && !state.owned.includes(item.needs));
        const owned = state.owned.includes(item.id);
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'row';
        row.dataset.id = item.id;
        if (locked) row.classList.add('locked');
        if (owned) row.classList.add('owned');
        if (index === selected) row.classList.add('selected');
        const icon = document.createElement('span');
        icon.className = 'icon';
        icon.innerHTML = locked ? ICON.chain : ICON[item.gauge === 'chest' ? 'body' : item.id === 'wrath' ? 'wrath' : 'glaive'];
        const name = document.createElement('span');
        name.className = 'name';
        name.textContent = hooks.t(item.nameId);
        const pips = document.createElement('span');
        pips.className = 'pips';
        pips.innerHTML = pipMarkup(item.pips, litPips(item, state));
        row.append(icon, name, pips);
        row.addEventListener('click', () => {
          selected = index;
          gesture = null;
          bought = '';
          listKey = '';
        });
        listEl.append(row);
      }
    }
  }

  function paint() {
    const state = hooks.getState?.();
    if (!state) return;
    const item = itemNow();
    const owned = state.owned.includes(item.id);
    const locked = Boolean(item.needs && !state.owned.includes(item.needs));
    const given = state.poured?.[item.id] ?? 0;
    const lines = brazierLines({
      locked,
      owned,
      poured: given,
      cost: item.cost,
      starved: starvedLatch && !owned && !locked,
      lockedText: hooks.t('brazier_locked'),
      ownedText: hooks.t('brazier_owned'),
      shortText: hooks.t('brazier_short'),
      partialText: hooks.t('brazier_partial'),
      buyText: hooks.t('brazier_buy'),
      holdText: hooks.t('brazier_hold'),
      takebackText: hooks.t('brazier_takeback'),
      leaveText: hooks.t('brazier_leave'),
    });

    titleEl.textContent = hooks.t('brazier_title');
    labelEl.textContent = hooks.t('orb_hud_label');
    countEl.textContent = String(state.orbs);
    soulsEl.classList.toggle('pulse', gesture === 'pour' || starvedLatch);
    nameEl.textContent = hooks.t(item.nameId);
    descEl.textContent = hooks.t(item.descId);
    statusEl.textContent = lines.status;
    partialEl.textContent = lines.partial === lines.status ? '' : lines.partial;
    barkEl.textContent = bought;
    const menuHint = hooks.menuHint?.() || '';
    holdEl.textContent = menuHint || lines.hold;
    takeEl.textContent = menuHint ? '' : lines.takeback;
    leaveEl.textContent = lines.leave;
    pipsEl.innerHTML = pipMarkup(item.pips, litPips(item, state));

    const key = `${state.owned.join('|')}:${state.tier}`;
    if (key !== listKey) {
      listKey = key;
      renderList(state);
    } else {
      const current = item.id;
      for (const row of listEl.querySelectorAll('.row')) {
        row.classList.toggle('selected', row.dataset.id === current);
      }
    }

    const quality = hooks.quality?.() ?? 'high';
    panel.classList.toggle('is-blur', quality !== 'low');
    const fill = fillFraction(given, item.cost, owned);
    gaugeEl.dataset.fill = fill.toFixed(4);
    gaugeEl.dataset.kind = item.gauge;
    gaugeEl.dataset.stream = gesture ? (streamFromGauge(gesture === 'refund' ? -1 : 1) ? 'back' : 'forward') : '';
    gaugeEl.classList.toggle('shudder', shudder > 0);
    gaugeEl.classList.toggle('owned', owned && !(flash > 0));

    const bladeBox = fitCanvas(blade, gaugeEl.clientWidth || 220, gaugeEl.clientHeight || 360);
    drawGauge(bladeBox.ctx, bladeBox.width, bladeBox.height, {
      kind: item.gauge,
      fill,
      flash,
      time: clock,
      owned,
      burst,
    });

    const moteBox = fitCanvas(motes, forge.clientWidth || 1, forge.clientHeight || 1);
    if (gesture) {
      const forgeRect = forge.getBoundingClientRect();
      const soulRect = soulsEl.getBoundingClientRect();
      const gaugeRect = gaugeEl.getBoundingClientRect();
      const hilt = item.gauge === 'chest' ? 0.78 : 0.72;
      drawStream(moteBox.ctx, moteBox.width, moteBox.height, {
        from: {
          x: soulRect.left + soulRect.width / 2 - forgeRect.left,
          y: soulRect.top + soulRect.height / 2 - forgeRect.top,
        },
        to: {
          x: gaugeRect.left + gaugeRect.width / 2 - forgeRect.left,
          y: gaugeRect.top + gaugeRect.height * hilt - forgeRect.top,
        },
        count: moteCount(quality),
        direction: gesture === 'refund' ? -1 : 1,
        time: clock,
      });
    } else {
      moteBox.ctx.clearRect(0, 0, moteBox.width, moteBox.height);
    }
  }

  function frame(now) {
    if (!open) return;
    const dtMs = Math.min(50, Math.max(0, now - last));
    last = now;
    const dt = dtMs / 1000;
    clock += dt;

    if (fArmed && !ignoreF && gesture !== 'refund' && pointerId == null && performance.now() - fDownAt >= TAP_MS) {
      begin('pour');
    }

    if (gesture) {
      const item = itemNow();
      const result = hooks.pour?.(item.id, progress, gesture === 'refund' ? -1 : 1, dtMs);
      if (result) {
        progress = result.progress;
        if (gesture === 'pour' && result.buckets > 0) audio.tick(result.poured, item.cost);
        if (result.starved && !starvedLatch) {
          starvedLatch = true;
          shudder = 0.2;
          audio.dull();
        }
        if (!result.starved) starvedLatch = false;
        if (result.done) {
          gesture = null;
          fArmed = false;
          flash = FLASH_S;
          const box = gaugeEl.getBoundingClientRect();
          burst = spawnBurst(box.width || 220, box.height || 360, item.gauge, moteCount(hooks.quality?.()));
          audio.sting();
          bought = result.bark ? hooks.t(result.bark) : '';
          progress = 1;
          listKey = '';
        }
      }
    }

    if (flash > 0) flash = Math.max(0, flash - dt);
    if (shudder > 0) shudder = Math.max(0, shudder - dt);
    burst = stepBurst(burst, dt);
    hooks.onTick?.(dtMs);
    paint();
    raf = requestAnimationFrame(frame);
  }

  return {
    show() {
      panel.hidden = false;
      if (open) return;
      open = true;
      ignoreF = hooks.isKeyDown?.('KeyF') === true;
      fArmed = false;
      gesture = null;
      listKey = '';
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    hide() {
      open = false;
      gesture = null;
      pointerId = null;
      fArmed = false;
      panel.hidden = true;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    open() { return open; },
  };
}
