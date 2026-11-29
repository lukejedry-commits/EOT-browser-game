/**
 * DOM health, MP, and Souls. No three.js draw calls.
 * Health fill is the orb olive (#9ccf3a). MP is the orb violet (#6a6cff).
 */

export function paintHud(root, state) {
  if (!root) return;
  const hud = root.querySelector('#hud');
  const fade = root.querySelector('#fade');
  if (!hud) return;
  const show = Boolean(state?.visible);
  hud.hidden = !show;
  if (!show) {
    if (fade) fade.style.opacity = '0';
    return;
  }
  const hp = hud.querySelector('[data-hp]');
  const mp = hud.querySelector('[data-mp]');
  const souls = hud.querySelector('[data-souls]');
  const label = hud.querySelector('[data-soul-label]');
  const hpNum = hud.querySelector('[data-hp-num]');
  const maxHp = Math.max(1, state.maxHp || 1);
  const maxMp = Math.max(1, state.maxMp || 1);
  if (hp) hp.style.transform = `scaleX(${Math.max(0, Math.min(1, state.hp / maxHp))})`;
  if (mp) mp.style.transform = `scaleX(${Math.max(0, Math.min(1, state.mp / maxMp))})`;
  if (souls) souls.textContent = String(state.souls ?? 0);
  if (label && state.soulLabel) label.textContent = state.soulLabel;
  if (hpNum) hpNum.textContent = String(Math.ceil(state.hp ?? 0));
  hud.classList.toggle('low', Boolean(state.low));
  if (fade) fade.style.opacity = String(state.fade ?? 0);
}

/**
 * Bottom-right action line. Charge clears carry no `action`, so they must
 * not replace a heavy that fired earlier in the same step.
 * Heavies read `heavy T1` / `heavy T2` / `heavy T3`.
 */
export function actionReadout(actions) {
  let label = null;
  if (!actions) return null;
  for (const item of actions) {
    if (!item || typeof item.action !== 'string' || item.action === 'contextmenu') continue;
    if (item.action === 'heavy') {
      const tier = item.tier >= 3 ? 3 : item.tier === 2 ? 2 : 1;
      label = `heavy T${tier}`;
    } else {
      label = item.action;
    }
  }
  return label;
}
