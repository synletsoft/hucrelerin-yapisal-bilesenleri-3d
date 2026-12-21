// Saat güdümlü küçük ara-değerleme (tween) ve zamanlayıcı motoru.
// Oyun döngüsü update(dt) ile ilerletir; testte zaman elle adımlanabilir.

const tweens = [];
const timers = [];
let clock = 0;
let quick = false; // "azaltılmış hareket" tercihinde geçişler anlık olur

export const ease = {
  linear: (t) => t,
  quadIn: (t) => t * t,
  quadOut: (t) => 1 - (1 - t) * (1 - t),
  quadInOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  cubicOut: (t) => 1 - Math.pow(1 - t, 3),
  cubicIn: (t) => t * t * t,
  cubicInOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  sineInOut: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  backOut: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  backOutBig: (t) => {
    const c1 = 2.6;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  elasticOut: (t) =>
    t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1,
};

export function setQuick(v) {
  quick = !!v;
}
export const isQuick = () => quick;
/** Geçiş süresi: azaltılmış harekette neredeyse sıfır. */
export const D = (sec) => (quick ? 0.001 : sec);
export const now = () => clock;

/**
 * target üzerindeki sayısal özellikleri hedef değerlere götürür.
 * Aynı hedefin aynı özelliğini süren eski geçişler o özelliği bırakır.
 */
export function to(target, props, opts = {}) {
  const { dur = 0.4, ease: e = ease.quadOut, delay = 0, onUpdate, onDone, scope = null } = opts;
  for (const o of tweens) {
    if (o.dead || o.target !== target) continue;
    for (const k in props) delete o.props[k];
    if (Object.keys(o.props).length === 0) o.dead = true; // üzerine yazıldı: onDone çağrılmaz
  }
  const tw = { target, props: { ...props }, dur: Math.max(0.0005, D(dur)), e, t: -delay, from: null, onUpdate, onDone, scope, dead: false };
  tweens.push(tw);
  return tw;
}

export function fromTo(target, from, props, opts = {}) {
  for (const k in from) target[k] = from[k];
  return to(target, props, opts);
}

/** target'a bağlı bütün geçişleri bitirmeden durdurur. */
export function kill(target) {
  for (const o of tweens) if (o.target === target) o.dead = true;
}

/** sec saniye sonra fn çalışır (oyun saatine göre). */
export function after(sec, fn, scope = null) {
  const h = { at: clock + Math.max(0, sec), fn, scope, dead: false };
  timers.push(h);
  timers.sort((a, b) => a.at - b.at);
  return h;
}

export function cancel(handle) {
  if (handle) handle.dead = true;
}

/** Bir kapsamın (bölüm, adım) bütün geçiş ve zamanlayıcılarını siler. */
export function clearScope(scope) {
  for (const o of tweens) if (o.scope === scope) o.dead = true;
  for (const h of timers) if (h.scope === scope) h.dead = true;
}

export function update(dt) {
  clock += dt;
  // zamanlayıcılar
  while (timers.length && (timers[0].dead || timers[0].at <= clock)) {
    const h = timers.shift();
    if (!h.dead) h.fn();
  }
  // geçişler
  const n = tweens.length;
  for (let i = 0; i < n; i++) {
    const tw = tweens[i];
    if (tw.dead) continue;
    tw.t += dt;
    if (tw.t < 0) continue;
    if (!tw.from) {
      tw.from = {};
      for (const k in tw.props) tw.from[k] = tw.target[k];
    }
    const p = Math.min(1, tw.t / tw.dur);
    const v = tw.e(p);
    for (const k in tw.props) tw.target[k] = tw.from[k] + (tw.props[k] - tw.from[k]) * v;
    if (tw.onUpdate) tw.onUpdate(v);
    if (p >= 1) {
      tw.dead = true;
      if (tw.onDone) tw.onDone();
    }
  }
  for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].dead) tweens.splice(i, 1);
}
