// Ses: oyunun özgün dört kaydı (media/) ile Web Audio üzerinde üretilen kısa efektler.
// Tarayıcılar sesi ancak kullanıcı dokunuşundan sonra açar; ilk dokunuşta bağlam uyanır.

const KEY = 'synlet-hyb3d-ses';
const FILES = { click: 'media/click.mp3', yanlis: 'media/false.mp3', dogru: 'media/true.mp3', kutlama: 'media/greeting.mp3' };

let ctx = null;
let master = null;
let echoIn = null;
let muted = false;
let silent = false; // test kipinde hiç ses yok
const raw = {}; // ad -> ArrayBuffer
const buffers = {}; // ad -> AudioBuffer

try {
  muted = localStorage.getItem(KEY) === '0';
} catch {
  /* depolama yoksa varsayılan: açık */
}

/** Destekleyen telefonlarda kısa titreşim (doğru hamlede tek, kural ihlalinde çift vuruş). */
export function haptic(pattern) {
  if (silent || muted || !navigator.vibrate) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* çerçeve içinde titreşime izin verilmeyebilir */
  }
}

export function setSilent(v) {
  silent = !!v;
}

/** Kayıtları indirir (çözme işlemi ilk dokunuştan sonra yapılır). */
export async function preload(onProgress) {
  const names = Object.keys(FILES);
  let done = 0;
  await Promise.all(
    names.map(async (n) => {
      try {
        const res = await fetch(FILES[n]);
        if (res.ok) raw[n] = await res.arrayBuffer();
      } catch {
        /* ses dosyası gelmezse oyun sessiz efektle sürer */
      }
      done++;
      if (onProgress) onProgress(done / names.length);
    }),
  );
}

function ensure(create = false) {
  if (silent) return null;
  if (!ctx) {
    if (!create) return null; // ses bağlamı yalnızca kullanıcı dokunuşuyla açılır
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp).connect(ctx.destination);
    // hafif yankı: çınlamalara derinlik verir
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.19;
    const fb = ctx.createGain();
    fb.gain.value = 0.28;
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    echoIn = ctx.createGain();
    echoIn.connect(delay);
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(master);
    for (const n of Object.keys(raw)) {
      const data = raw[n].slice(0);
      ctx.decodeAudioData(data).then(
        (b) => {
          buffers[n] = b;
        },
        () => {},
      );
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** Kullanıcı dokunuşlarında çağrılır: ses bağlamını açar ya da uyandırır. */
export function unlock() {
  if (!muted) ensure(true);
}

function sample(name, vol = 0.7, rate = 1) {
  const c = ensure();
  if (!c || !buffers[name]) return false;
  const src = c.createBufferSource();
  src.buffer = buffers[name];
  src.playbackRate.value = rate;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(g).connect(master);
  src.start();
  return true;
}

function tone({ f = 440, f2 = f, t = 0.12, type = 'sine', v = 0.12, at = 0, attack = 0.008, echo = 0 }) {
  const c = ensure();
  if (!c) return;
  const t0 = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2 !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + t);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(v, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + t);
  o.connect(g).connect(master);
  if (echo && echoIn) {
    const s = c.createGain();
    s.gain.value = echo;
    g.connect(s).connect(echoIn);
  }
  o.start(t0);
  o.stop(t0 + t + 0.05);
}

/** Tokmakla vurulan cam çubuk tınısı: temel ses + iki üst ses. */
function bell(f, v = 0.12, t = 0.5, at = 0, echo = 0.3) {
  tone({ f, t, v, at, echo });
  tone({ f: f * 2, t: t * 0.6, v: v * 0.32, at, echo: echo * 0.5 });
  tone({ f: f * 3.01, t: t * 0.3, v: v * 0.1, at });
}

function noise({ t = 0.3, f = 600, f2 = 2400, q = 1.2, v = 0.05, at = 0 }) {
  const c = ensure();
  if (!c) return;
  const t0 = c.currentTime + at;
  const len = Math.ceil(c.sampleRate * (t + 0.05));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = q;
  bp.frequency.setValueAtTime(f, t0);
  bp.frequency.exponentialRampToValueAtTime(f2, t0 + t);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(v, t0 + t * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + t);
  src.connect(bp).connect(g).connect(master);
  src.start(t0);
  src.stop(t0 + t + 0.05);
}

// Yapıların notaları: hücre kuruldukça ses incelir (do pentatonik, iki sekizli).
const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

const fx = {
  click: () => sample('click', 0.55) || tone({ f: 880, t: 0.035, v: 0.05 }),
  tap: () => tone({ f: 880, t: 0.035, v: 0.05 }),
  sec: () => {
    tone({ f: 520, f2: 700, t: 0.07, type: 'triangle', v: 0.07 });
  },
  al: () => tone({ f: 620, f2: 790, t: 0.06, v: 0.08 }),
  ustunde: () => tone({ f: 1180, t: 0.03, v: 0.03 }),
  birak: () => tone({ f: 420, f2: 300, t: 0.09, type: 'triangle', v: 0.12 }),
  geri: () => tone({ f: 360, f2: 230, t: 0.14, v: 0.08 }),
  gerial: () => {
    tone({ f: 640, f2: 400, t: 0.11, v: 0.09 });
    tone({ f: 480, f2: 300, t: 0.12, v: 0.06, at: 0.06 });
  },
  pop: () => tone({ f: 540, f2: 960, t: 0.09, type: 'triangle', v: 0.12, echo: 0.2 }),
  // yapı yerine oturdu: sıradaki nota; katmanlarda bir sekizli alttan eşlik gelir
  yapi: (step = 0, layer = false) => {
    const f = SCALE[Math.max(0, Math.min(SCALE.length - 1, step))];
    bell(f, 0.13, 0.55);
    if (layer) bell(f / 2, 0.07, 0.7, 0.02, 0.2);
  },
  dogru: () => {
    sample('dogru', 0.5);
  },
  yanlis: () => {
    if (!sample('yanlis', 0.6)) tone({ f: 196, f2: 150, t: 0.24, type: 'square', v: 0.05 });
    tone({ f: 147, t: 0.22, type: 'triangle', v: 0.07, at: 0.02 });
  },
  yuksel: () => {
    tone({ f: 240, f2: 760, t: 0.45, type: 'sawtooth', v: 0.03 });
    tone({ f: 360, f2: 1140, t: 0.45, v: 0.045 });
  },
  dolu: () => {
    tone({ f: 170, t: 0.09, type: 'triangle', v: 0.1 });
    tone({ f: 170, t: 0.09, type: 'triangle', v: 0.1, at: 0.11 });
  },
  // özel durum (beklenmedik yerde karşılaşılan yapı)
  sicra: () => {
    tone({ f: 587, f2: 880, t: 0.22, type: 'triangle', v: 0.1, echo: 0.3 });
    bell(1318.5, 0.07, 0.6, 0.2);
  },
  // hücre tamamlandı: kısa parıltı
  parilti: () => [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => bell(f, 0.07, 0.5, i * 0.07)),
  ipucu: () => {
    bell(880, 0.06, 0.35);
    bell(1174.66, 0.05, 0.35, 0.12);
  },
  gecis: () => noise({ t: 0.42, f: 420, f2: 1800, v: 0.035 }),
  kilit: () => {
    bell(523.25, 0.1, 0.4);
    bell(659.25, 0.1, 0.4, 0.09);
    bell(783.99, 0.11, 0.7, 0.18);
  },
  kutlama: () => {
    sample('kutlama', 0.6);
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => bell(f, 0.09, 0.7, 0.05 + i * 0.1));
  },
};

export const sfx = {
  play(name, ...args) {
    if (muted || silent) return;
    try {
      if (fx[name]) fx[name](...args);
    } catch {
      /* ses hatası oyunu durdurmaz */
    }
  },
  get muted() {
    return muted;
  },
  set muted(v) {
    muted = !!v;
    try {
      localStorage.setItem(KEY, muted ? '0' : '1');
    } catch {
      /* yok say */
    }
    if (!muted) ensure(true); // düğmeye basış bir kullanıcı dokunuşudur
  },
};
