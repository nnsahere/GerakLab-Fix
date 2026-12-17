export function motion(x, v, a, t, brake = false) {
  if (
    ![x, v, a, t].every(Number.isFinite) ||
    Math.abs(x) > 1000 ||
    Math.abs(v) > 100 ||
    Math.abs(a) > 50 ||
    t <= 0 ||
    t > 3600
  )
    throw Error(
      "Periksa rentang posisi, kecepatan, percepatan dan waktu. Waktu harus lebih dari 0.",
    );
  let stop = a ? -v / a : Infinity;
  let turn = stop > 0 && stop <= t;
  let u = brake && turn ? stop : t;
  let s = v * u + (a * u * u) / 2;
  let d =
    turn && !brake
      ? Math.abs(v * stop + (a * stop * stop) / 2) +
        Math.abs(s - (v * stop + (a * stop * stop) / 2))
      : Math.abs(s);
  return { s, x: x + s, v: v + a * u, d, avg: s / t, stop: turn ? stop : null };
}
export function parabola(v, angle, h, g) {
  if (
    ![v, angle, h, g].every(Number.isFinite) ||
    v <= 0 ||
    v > 100 ||
    angle < 0 ||
    angle > 90 ||
    h < 0 ||
    h > 1000 ||
    g < 1 ||
    g > 30 ||
    (!angle && !h)
  )
    throw Error(
      "Periksa rentang masukan. Sudut dan tinggi tidak boleh sama-sama nol.",
    );
  let vx = v * Math.cos((angle * Math.PI) / 180),
    vy = v * Math.sin((angle * Math.PI) / 180),
    T = (vy + Math.sqrt(vy * vy + 2 * g * h)) / g;
  return {
    vx,
    vy,
    T,
    peak: vy / g,
    height: h + (vy * vy) / (2 * g),
    range: vx * T,
    speed: Math.hypot(vx, vy - g * T),
  };
}
