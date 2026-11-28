/**
 * Critically damped springs. The step is the closed-form solution for a
 * fixed target, so 30 fps and 60 fps land on the same pose.
 * Settle time is when a rest-to-step response has 5% left: (1+ωt)e^{-ωt} = 0.05.
 */

export const POSITION_SETTLE_S = 0.3;
export const LOOK_SETTLE_S = 0.2;
export const SETTLE_RESIDUAL = 0.05;

export function springResidual(u) {
  return (1 + u) * Math.exp(-u);
}

export function settleOmega(seconds, residual = SETTLE_RESIDUAL) {
  let u = 5;
  for (let i = 0; i < 16; i += 1) {
    const e = Math.exp(-u);
    const f = (1 + u) * e - residual;
    const df = -u * e;
    if (Math.abs(df) < 1e-12) break;
    u -= f / df;
  }
  return u / seconds;
}

export const POSITION_OMEGA = settleOmega(POSITION_SETTLE_S);
export const LOOK_OMEGA = settleOmega(LOOK_SETTLE_S);

export function createSpring3(value, omega) {
  return {
    value: { x: value.x, y: value.y, z: value.z },
    velocity: { x: 0, y: 0, z: 0 },
    omega,
  };
}

export function snapSpring3(spring, value) {
  spring.value.x = value.x;
  spring.value.y = value.y;
  spring.value.z = value.z;
  spring.velocity.x = 0;
  spring.velocity.y = 0;
  spring.velocity.z = 0;
  return spring.value;
}

/** Analytic critically damped step toward `target`. Does not overshoot. */
export function stepSpring3(spring, target, dt) {
  if (!(dt > 0)) return spring.value;
  const w = spring.omega;
  const e = Math.exp(-w * dt);
  for (const key of ['x', 'y', 'z']) {
    const x = spring.value[key];
    const v = spring.velocity[key];
    const A = x - target[key];
    const B = v + w * A;
    const grow = A + B * dt;
    spring.value[key] = target[key] + grow * e;
    spring.velocity[key] = (B - w * grow) * e;
  }
  return spring.value;
}

export function createSpring1(value, omega) {
  return { value, velocity: 0, omega };
}

export function stepSpring1(spring, target, dt) {
  if (!(dt > 0)) return spring.value;
  const w = spring.omega;
  const e = Math.exp(-w * dt);
  const A = spring.value - target;
  const B = spring.velocity + w * A;
  const grow = A + B * dt;
  spring.value = target + grow * e;
  spring.velocity = (B - w * grow) * e;
  return spring.value;
}

/**
 * Dolly distance. Increasing distance (pull back) settles in 0.5 s.
 * Decreasing distance (push in) settles in 1.0 s.
 */
export function stepDollyDistance(spring, target, dt, { pullBackS = 0.5, pushInS = 1.0 } = {}) {
  const settle = target >= spring.value ? pullBackS : pushInS;
  spring.omega = settleOmega(settle);
  return stepSpring1(spring, target, dt);
}
