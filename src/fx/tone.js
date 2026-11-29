/**
 * Short synthetic cues. Missing WebAudio is a no-op.
 * Whoosh, ratchet, clunk, and a stone grind. No samples.
 */

export function createTone() {
  let ctx = null;
  let grind = null;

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

  function blip(freq, dur, gain, type = 'triangle') {
    const node = audio();
    if (!node) return false;
    const osc = node.createOscillator();
    const amp = node.createGain();
    osc.type = type;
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
    whoosh() {
      return blip(180, 0.12, 0.04, 'sawtooth');
    },
    click() {
      return blip(540, 0.03, 0.03, 'square');
    },
    clatter() {
      blip(220, 0.05, 0.03, 'square');
      return blip(140, 0.08, 0.03, 'square');
    },
    clunk() {
      return blip(70, 0.16, 0.06, 'sine');
    },
    grind() {
      const node = audio();
      if (!node) return false;
      if (grind) return true;
      const osc = node.createOscillator();
      const amp = node.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 48;
      amp.gain.value = 0.02;
      osc.connect(amp);
      amp.connect(node.destination);
      osc.start();
      grind = { osc, amp };
      return true;
    },
    silence() {
      if (!grind || !ctx) return false;
      const now = ctx.currentTime;
      grind.amp.gain.setValueAtTime(0.02, now);
      grind.amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      grind.osc.stop(now + 0.1);
      grind = null;
      return true;
    },
  };
}
