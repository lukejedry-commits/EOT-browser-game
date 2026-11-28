/**
 * Sound hook for the Soul pour. A rising tick about every 10 Souls,
 * a dull tick when the purse runs out, and a short sting when the
 * gauge fills. Missing WebAudio is a no-op so the pour still completes.
 */

export function createPourAudio() {
  let ctx = null;

  function audio() {
    const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctor) return null;
    if (!ctx) {
      try {
        ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, gain) {
    const node = audio();
    if (!node) return false;
    const osc = node.createOscillator();
    const amp = node.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const now = node.currentTime;
    amp.gain.setValueAtTime(Math.max(0.0001, gain), now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(amp);
    amp.connect(node.destination);
    osc.start(now);
    osc.stop(now + dur);
    return true;
  }

  return {
    tick(poured, cost) {
      const rise = Math.min(1, (poured | 0) / Math.max(1, cost | 0));
      return tone(180 + rise * 440, 0.035, 0.03);
    },
    dull() {
      return tone(96, 0.09, 0.045);
    },
    sting() {
      return tone(460, 0.16, 0.05);
    },
  };
}
