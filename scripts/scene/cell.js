// Katmanlı hücre maketi: bakteri, hayvan hücresi ve bitki hücresi. Her sınır katmanı bir kâse ve bir
// kapaktır; kâsenin içinde sitoplazma jölesi ve yapılar durur. Kapaklar dıştan içe açılır, içten dışa kapanır.
// Kural denetimi (katman düzeni, prokaryot–ökaryot ayrımı, yapı–görev ilişkisi) de buradadır: check ve nextMove.
import * as THREE from '../vendor/three.bundle.min.js';
import * as tw from '../core/tween.js';
import { CELLS, CELL_KEYS, STRUCT, STRUCT_KEYS } from '../data/cells.js';
import * as P from './parts.js';
import { softDotTexture, PODIUM_TOP } from './environment.js';
import { COLORS as C, PALETTES } from './palette.js';

const PI = Math.PI;

/** Sahne ölçüleri: hücrelerin derinliği (kesit düzleminden dibe) ve kapsadıkları yarıçap. */
export const G = {
  bakteri: { depth: 0.6, reach: 1.5 },
  hayvan: { depth: 0.64, reach: 1.25 },
  bitki: { depth: 0.52, reach: 1.5 },
  GAP: 0.014, // kâsenin dibi ile kaide arasındaki pay
  LID_RISE: 0.8, // açılan kapağın kaybolmadan önce yükseldiği yol
  HOVER_0: 0.44, // havada duran en alttaki kapağın yüksekliği
  HOVER_STEP: 0.4,
};

// Kamera kutusu: olağan görüş ve kapakların havada durduğu (yüksek) görüş.
const VIEWS = {
  normal: { target: [0, 0.12, 0], box: [3.5, 2.25, 1.3] },
  tall: { target: [0, 0.84, 0], box: [3.5, 3.7, 1.3] },
};
let viewMode = 'normal';
/** Maketi çerçeveleyen kamera kutusu (etkin görüşe göre). */
export const VIEW = {
  get mode() {
    return viewMode;
  },
  get target() {
    return VIEWS[viewMode].target;
  },
  get box() {
    return VIEWS[viewMode].box;
  },
  set(mode) {
    viewMode = VIEWS[mode] ? mode : 'normal';
  },
};

/** Bir yapının yerleşebilmesi için önce yerinde olması gereken yapılar (katman düzeni). */
const NEED = { sito: ['zar'], duvar: ['zar'], kapsul: ['duvar'], kamci: ['duvar'], pilus: ['duvar'] };
const needOf = (key) => NEED[key] || (STRUCT[key].tur === 'ic' ? ['sito'] : []);

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function createCell(ctx, { env = null, theme = 'dark' } = {}) {
  const cheap = ctx.quality.cheap;
  let Pal = PALETTES[theme].cell;
  const group = new THREE.Group();
  group.name = 'hucre';

  // ---------- malzemeler ----------
  /** Sırlı seramik: rengi köşe renginden gelir; kendi ışığı ve kısa parlama için iki ek değişken taşır. */
  function ceramic(extra = {}) {
    const base = { vertexColors: true, roughness: 0.3, metalness: 0, ...extra };
    const m = cheap ? new THREE.MeshStandardMaterial(base) : new THREE.MeshPhysicalMaterial({ clearcoat: 0.75, clearcoatRoughness: 0.2, ...base });
    const u = { uGlow: { value: Pal.glow }, uFlash: { value: new THREE.Color(0xffffff) }, uFlashK: { value: 0 } };
    m.userData.u = u;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uGlow; uniform vec3 uFlash; uniform float uFlashK;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGlow;')
        .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uFlash, uFlashK);\n#include <opaque_fragment>');
    };
    return m;
  }
  /** Jöle (sitoplazma): yarı saydam, kenarlara doğru koyulaşır. */
  function jelly(opacity) {
    const params = { color: Pal.jelly.color, emissive: Pal.jelly.color, emissiveIntensity: Pal.jelly.glow, roughness: 0.14, metalness: 0, transparent: true, opacity, depthWrite: false };
    const m = cheap ? new THREE.MeshStandardMaterial(params) : new THREE.MeshPhysicalMaterial({ ...params, clearcoat: 1, clearcoatRoughness: 0.12 });
    const edge = new THREE.Color(Pal.jelly.edge);
    m.userData.edge = edge;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uEdge = { value: edge };
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uEdge;')
        .replace(
          '#include <opaque_fragment>',
          `float jRim = pow(1.0 - saturate(abs(dot(normalize(vViewPosition), normal))), 2.0);
           outgoingLight = mix(outgoingLight, uEdge, jRim * 0.5);
           diffuseColor.a = saturate(diffuseColor.a + jRim * 0.5);
           #include <opaque_fragment>`,
        );
    };
    return m;
  }

  // ---------- yapı kayıtları ----------
  const base = { state: 'out', hi: 0, hiT: 0, dim: 1, dimT: 1 };
  /** Sınır katmanı: kâse ve kapak. Kapak, kâsenin x ekseninde yarım tur döndürülmüşüdür. */
  function layerRec(key, geo, hex, own = true) {
    const g = P.prep(geo, hex);
    const c = P.center(g);
    const mat = ceramic();
    const obj = new THREE.Mesh(g, mat);
    obj.position.copy(c);
    obj.visible = false;
    const lidMat = ceramic({ transparent: true });
    const lid = new THREE.Mesh(g, lidMat);
    lid.rotation.x = PI;
    lid.position.set(c.x, -c.y, -c.z);
    const lidG = new THREE.Group();
    lidG.add(lid);
    lidG.visible = false;
    return { ...base, key, own, kind: 'layer', obj, home: c.clone(), mats: [mat], lidG, lidMat, lidT: { v: 0 }, hv: { v: 0 }, hoverH: 0, hoverOp: 1 };
  }
  function jellyRec(key, geo) {
    const c = P.center(geo);
    const mat = jelly(Pal.jelly.opacity);
    const obj = new THREE.Mesh(geo, mat);
    obj.position.copy(c);
    obj.visible = false;
    obj.renderOrder = 2;
    const lidMat = jelly(Pal.jelly.lid);
    const lid = new THREE.Mesh(geo, lidMat);
    lid.rotation.x = PI;
    lid.position.set(c.x, -c.y, -c.z);
    lid.renderOrder = 3;
    const lidG = new THREE.Group();
    lidG.add(lid);
    lidG.visible = false;
    return { ...base, key, own: true, kind: 'jelly', obj, home: c.clone(), mats: [], jelly: mat, lidG, lidMat, lidT: { v: 0 }, hv: { v: 0 }, hoverH: 0, hoverOp: 1 };
  }
  function solidRec(key, geo, own = true, matExtra = null) {
    const c = P.center(geo);
    const mat = ceramic(matExtra || {});
    const obj = new THREE.Mesh(geo, mat);
    obj.position.copy(c);
    obj.visible = false;
    return { ...base, key, own, kind: 'solid', obj, home: c.clone(), mats: [mat] };
  }

  /** Verilen bölgenin içine, engellere değmeyen n nokta dağıtır (ribozomlar). */
  function scatter(n, sample, blocks, seed) {
    const rnd = P.rng(seed);
    const out = [];
    for (let guard = 0; out.length < n && guard < n * 80; guard++) {
      const [x, z] = sample(rnd);
      if (blocks.some(([ox, oz, r]) => Math.hypot(x - ox, z - oz) < r)) continue;
      if (out.some((p) => Math.hypot(p[0] - x, p[2] - z) < 0.09)) continue;
      out.push([x, 0.012 + rnd() * 0.02, z]);
    }
    return out;
  }
  const inDisc = (r) => (rnd) => {
    const a = rnd() * 2 * PI;
    const d = Math.sqrt(rnd()) * r;
    return [Math.cos(a) * d, Math.sin(a) * d];
  };
  const inStadium = (R, L) => (rnd) => {
    for (;;) {
      const x = (rnd() * 2 - 1) * (L + R);
      const z = (rnd() * 2 - 1) * R;
      const dx = Math.max(0, Math.abs(x) - L);
      if (dx * dx + z * z <= R * R) return [x, z];
    }
  };
  const inHex = (R) => (rnd) => {
    const inr = (R * Math.sqrt(3)) / 2;
    for (;;) {
      const x = (rnd() * 2 - 1) * R;
      const z = (rnd() * 2 - 1) * inr;
      if (Math.abs(z) <= (R - Math.abs(x)) * Math.sqrt(3)) return [x, z];
    }
  };

  // ---------- üç hücre ----------
  function buildBacterium() {
    const L = 0.8;
    const r = {};
    r.kapsul = layerRec('kapsul', P.capsuleBowl(0.6, L, 0.088), C.kapsul);
    r.duvar = layerRec('duvar', P.capsuleBowl(0.506, L, 0.06), C.duvar);
    r.zar = layerRec('zar', P.capsuleBowl(0.44, L, 0.034), C.zar);
    r.sito = jellyRec('sito', P.capsuleFill(0.402, L));
    r.nukleoit = solidRec('nukleoit', P.place(P.nucleoid(C.nukleoit), { p: [-0.06, 0.04, 0] }));
    r.plazmit = solidRec('plazmit', P.plasmids(C.plazmit, [
      [0.9, 0.035, 0.05, 0.22],
      [-0.97, 0.035, -0.04, -0.3],
    ]));
    r.ribozom = solidRec('ribozom', P.ribosomes(C.ribozom, scatter(34, inStadium(0.34, L), [[0.9, 0.05, 0.14], [-0.97, -0.04, 0.14]], 3)));
    const y = -0.588; // kamçıların kaideye değdiği yükseklik
    r.kamci = solidRec('kamci', P.flagella(C.kamci, [
      [[1.06, -0.13, 0.1], [1.28, -0.23, 0.17], [1.56, -0.44, 0.34], [1.72, y, 0.64], [1.5, y, 0.96], [1.12, y, 1.07], [0.78, y, 0.97], [0.46, y, 1.08]],
      [[1.04, -0.15, -0.12], [1.26, -0.25, -0.2], [1.6, -0.47, -0.36], [1.79, y, -0.66], [1.55, y, -0.99], [1.14, y, -1.04], [0.82, y, -0.9]],
    ]));
    const pili = P.pili(C.pilus, 0.49, L);
    r.pilus = solidRec('pilus', pili.lower);
    r.pilus.topGeo = pili.upper;
    // bu hücreye ait olmayan, denendiğinde kısa süre görünen yapılar
    const w = {};
    w.cekirdek = solidRec('cekirdek', P.place(P.nucleus(0.25, C.cekirdek), { r: [0, 1.08, 0], p: [0.12, 0.04, 0] }), false);
    w.mito = solidRec('mito', P.place(P.mitochondrion(C.mito), { r: [0, 0.2, 0], p: [-0.5, 0.05, 0.02] }), false);
    w.kloroplast = solidRec('kloroplast', P.place(P.chloroplast(C.kloroplast), { p: [0.55, 0.04, -0.02] }), false);
    return { recs: r, wrongs: w, depth: G.bakteri.depth, reach: G.bakteri.reach, shadow: [1.9, 1.15] };
  }

  function buildAnimal() {
    const a = 1.2;
    const b = G.hayvan.depth;
    const th = 0.05;
    const N = [-0.08, -0.1]; // çekirdeğin yeri (x, z)
    const r = {};
    r.zar = layerRec('zar', P.ellipsoidBowl(a, b, th), C.zar);
    r.sito = jellyRec('sito', P.ellipsoidFill(a - th - 0.004, b - th - 0.004));
    r.cekirdek = solidRec('cekirdek', P.place(P.nucleus(0.34, C.cekirdek), { r: [0, 1.08, 0], p: [N[0], 0.05, N[1]] }));
    r.er = solidRec('er', P.place(P.er(C.er, { r0: 0.42, dr: 0.1, n: 4, a0: -1.5, a1: 0.35, h: 0.2 }), { p: [N[0], -0.04, N[1]] }));
    r.golgi = solidRec('golgi', P.place(P.golgi(C.golgi), { r: [0, 0.45, 0], p: [-0.5, -0.02, 0.45] }));
    r.mito = solidRec(
      'mito',
      P.join([
        P.place(P.mitochondrion(C.mito, true), { r: [0, -0.3, 0], p: [0.5, 0.095, 0.68] }),
        P.place(P.mitochondrion(C.mito), { r: [0, 1.0, 0], p: [-0.7, 0.05, -0.55] }),
        P.place(P.mitochondrion(C.mito), { r: [0, 1.75, 0], p: [-0.92, 0.05, -0.02] }),
      ]),
    );
    r.lizozom = solidRec('lizozom', P.beads([[0.1, 0.035, 0.96, 0.06], [0.9, 0.035, 0.4, 0.055], [0.98, 0.03, -0.22, 0.05], [-0.22, 0.035, 0.98, 0.052]], C.lizozom));
    r.sentrozom = solidRec('sentrozom', P.place(P.centrosome(C.sentrozom), { r: [0, 0.5, 0], p: [-0.6, -0.01, 0.02] }));
    r.koful = solidRec('koful', P.beads([[-0.3, 0.03, -0.82, 0.09], [0.38, 0.025, -0.97, 0.07], [-0.98, 0.03, 0.42, 0.08]], C.koful.body, 20), true, { roughness: 0.08 });
    const blocks = [[N[0], N[1], 0.46], [0.3, -0.35, 0.5], [-0.5, 0.5, 0.36], [0.5, 0.68, 0.34], [-0.7, -0.55, 0.3], [-0.92, -0.02, 0.26], [-0.6, 0.02, 0.2], [0.1, 0.96, 0.1], [0.9, 0.4, 0.1], [0.98, -0.22, 0.1], [-0.22, 0.98, 0.1], [-0.3, -0.82, 0.14], [0.38, -0.97, 0.12], [-0.98, 0.42, 0.13]];
    const ribs = scatter(44, inDisc(1.05), blocks, 5);
    r.ribozom = solidRec('ribozom', P.ribosomes(C.ribozom, ribs));
    // dışarı verilecek bir proteinin yolu: endoplazmik retikulumun yanındaki bir ribozomdan hücre zarına
    const rb = ribs.reduce((m, q) => (Math.hypot(q[0] - 0.82, q[2] + 0.3) < Math.hypot(m[0] - 0.82, m[2] + 0.3) ? q : m));
    const route = [
      { key: 'ribozom', p: [rb[0], rb[1] + 0.05, rb[2]] },
      { key: 'er', p: [N[0] + 0.62 * Math.cos(-0.45), 0.15, N[1] + 0.62 * Math.sin(-0.45)] },
      { key: 'golgi', p: [-0.5, 0.13, 0.45] },
      { key: 'zar', p: [-0.87, 0.07, 0.78] },
    ];
    const w = {};
    w.duvar = layerRec('duvar', P.ellipsoidBowl(a + 0.14, b + 0.1, 0.12), C.duvar, false);
    w.kloroplast = solidRec('kloroplast', P.place(P.chloroplast(C.kloroplast, true), { r: [0, 0.3, 0], p: [0.08, 0.075, 0.5] }), false);
    w.nukleoit = solidRec('nukleoit', P.place(P.nucleoid(C.nukleoit, { X: 0.3, Z: 0.11, r: 0.022 }), { p: [0.1, 0.05, 0.52] }), false);
    return { recs: r, wrongs: w, route, depth: b, reach: G.hayvan.reach, shadow: [1.6, 1.5] };
  }

  function buildPlant() {
    const R = 1.36;
    const d = G.bitki.depth;
    const SQ = 2 / Math.sqrt(3);
    const Rz = R - 0.13 * SQ - 0.004; // zarın köşe yarıçapı
    const Rs = Rz - 0.04 * SQ - 0.004; // sitoplazmanın köşe yarıçapı
    const N = [0.62, -0.38];
    const r = {};
    r.duvar = layerRec('duvar', P.hexTray(R, 0.13, d, { stubs: 0.26 }), C.duvar);
    r.zar = layerRec('zar', P.hexTray(Rz, 0.04, d - 0.134, { round: 0.07 }), C.zar);
    r.sito = jellyRec('sito', P.hexFill(Rs, d - 0.178));
    r.koful = solidRec('koful', P.place(P.centralVacuole(C.koful), { r: [0, 0.32, 0], p: [-0.42, 0.03, -0.3] }), true, { roughness: 0.08 });
    r.cekirdek = solidRec('cekirdek', P.place(P.nucleus(0.28, C.cekirdek), { r: [0, 0.8, 0], p: [N[0], 0.05, N[1]] }));
    r.er = solidRec('er', P.place(P.er(C.er, { r0: 0.36, dr: 0.088, n: 3, a0: 0.72, a1: 2.1, h: 0.18, seed: 9 }), { p: [N[0], -0.04, N[1]] }));
    r.golgi = solidRec('golgi', P.place(P.golgi(C.golgi), { s: 0.88, r: [0, 0.2, 0], p: [-0.36, -0.02, 0.5] }));
    r.mito = solidRec(
      'mito',
      P.join([P.place(P.mitochondrion(C.mito, true), { r: [0, -0.12, 0], p: [0.36, 0.095, 0.7] }), P.place(P.mitochondrion(C.mito), { r: [0, 0.5, 0], p: [-0.66, 0.05, 0.42] })]),
    );
    const leaf = (open, x, z, rot) => P.place(P.chloroplast(C.kloroplast, open), { r: [0, rot, 0], p: [x, open ? 0.075 : 0.045, z] });
    r.kloroplast = solidRec('kloroplast', P.join([leaf(true, 0.02, 0.26, 0.3), leaf(false, -0.9, 0.04, 1.57), leaf(false, -0.52, -0.82, 0.08), leaf(false, -0.03, -0.86, -0.1), leaf(false, 0.42, -0.82, 0.4), leaf(false, 0.7, 0.36, -0.3)]));
    const blocks = [[-0.42, -0.3, 0.62], [-0.02, -0.2, 0.38], [N[0], N[1], 0.6], [-0.36, 0.62, 0.34], [0.36, 0.7, 0.33], [-0.66, 0.42, 0.3], [0.02, 0.26, 0.25], [-0.9, 0.04, 0.24], [-0.52, -0.82, 0.24], [-0.03, -0.86, 0.24], [0.42, -0.82, 0.24], [0.7, 0.36, 0.24]];
    r.ribozom = solidRec('ribozom', P.ribosomes(C.ribozom, scatter(34, inHex(Rs - 0.08), blocks, 8)));
    const w = {};
    w.sentrozom = solidRec('sentrozom', P.place(P.centrosome(C.sentrozom), { r: [0, 0.5, 0], p: [0.02, 0.0, 0.56] }), false);
    w.kapsul = layerRec('kapsul', P.hexTray(R + 0.16, 0.11, d + 0.1, { round: 0.2 }), C.kapsul, false);
    w.nukleoit = solidRec('nukleoit', P.place(P.nucleoid(C.nukleoit, { X: 0.28, Z: 0.1, r: 0.022 }), { p: [0.02, 0.05, 0.56] }), false);
    return { recs: r, wrongs: w, depth: d, reach: G.bitki.reach, shadow: [1.75, 1.6] };
  }

  const cells = {};
  const builders = { bakteri: buildBacterium, hayvan: buildAnimal, bitki: buildPlant };
  for (const id of CELL_KEYS) {
    const c = builders[id]();
    c.id = id;
    c.g = new THREE.Group();
    c.g.name = id;
    c.g.position.y = PODIUM_TOP + c.depth + G.GAP;
    c.g.visible = false;
    c.layers = CELLS[id].katmanlar; // dıştan içe
    c.all = { ...c.wrongs, ...c.recs };
    for (const key in c.all) {
      const rec = c.all[key];
      rec.cell = id;
      c.g.add(rec.obj);
      if (rec.lidG && rec.own) c.g.add(rec.lidG);
    }
    // kapakların çizim sırası: dıştaki sonra çizilir (yarı saydamken içi doğru görünür)
    c.layers.forEach((key, i) => {
      const rec = c.recs[key];
      if (rec.kind === 'layer') rec.lidG.children[0].renderOrder = 4 + (c.layers.length - i);
    });
    // pilusların kapakta kalan yarısı kapsülün kapağıyla birlikte kalkar
    if (c.recs.pilus && c.recs.pilus.topGeo) {
      const top = new THREE.Mesh(c.recs.pilus.topGeo, c.recs.kapsul.lidMat);
      top.visible = false;
      top.renderOrder = 4 + c.layers.length;
      c.recs.kapsul.lidG.add(top);
      c.recs.pilus.top = top;
    }
    // hücre boşken yerini gösteren soluk kalıp (ilk yerleşecek katmanın, zarın biçimi)
    const ghostMat = new THREE.MeshBasicMaterial({ color: Pal.ghost.color, transparent: true, opacity: Pal.ghost.opacity, depthWrite: false, toneMapped: false });
    c.ghost = new THREE.Mesh(c.recs.zar.obj.geometry, ghostMat);
    c.ghost.position.copy(c.recs.zar.home);
    c.ghost.renderOrder = 1;
    c.g.add(c.ghost);
    cells[id] = c;
    group.add(c.g);
  }

  // ---------- kaide üzerindeki gölge ve görev halkası ----------
  const blob = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ map: softDotTexture(), color: Pal.blob.color, transparent: true, opacity: Pal.blob.opacity, depthWrite: false, toneMapped: false }));
  blob.rotation.x = -PI / 2;
  blob.position.y = PODIUM_TOP + 0.004;
  blob.renderOrder = -1;
  group.add(blob);

  // görev halkası: hücrenin her yapısı için bir dilim; yapı yerleşince dilim yanar
  const gauge = new THREE.Group();
  gauge.position.y = PODIUM_TOP + 0.006;
  gauge.rotation.x = -PI / 2;
  group.add(gauge);
  const arcs = [];
  function buildGauge(n) {
    for (const a of arcs) {
      gauge.remove(a);
      a.geometry.dispose();
      a.material.dispose();
    }
    arcs.length = 0;
    const gap = 0.045;
    const span = (2 * PI) / n - gap;
    for (let i = 0; i < n; i++) {
      // ilk dilim önde (kameraya bakan tarafta) başlar ve saat yönünde ilerler
      const start = -PI / 2 - gap / 2 - (i + 1) * ((2 * PI) / n) + gap;
      const m = new THREE.Mesh(new THREE.RingGeometry(1.585, 1.66, Math.max(8, Math.round(64 / n)), 1, start, span), new THREE.MeshBasicMaterial({ color: Pal.gauge.off, transparent: true, opacity: Pal.gauge.offOpacity, depthWrite: false, toneMapped: false }));
      m.renderOrder = -1;
      m.userData.k = 0;
      gauge.add(m);
      arcs.push(m);
    }
  }

  // ---------- durum ----------
  let cur = CELL_KEYS[0];
  let placed = []; // geçerli hücrede yerleşmiş yapılar, yerleşme sırasıyla
  let open = true; // kapaklar açık mı (kesit görünümü)
  let peelNow = null; // elle seçilmiş kapak düzeyi; null ise open belirler
  let alertOn = false;
  let hoverOn = false;
  let clock = 0;
  const api = { onTap: null };

  const cell = () => cells[cur];
  const count = () => placed.length;
  const has = (key) => placed.includes(key);
  const config = () => ({ cell: cur, yapilar: placed.slice() });
  const placedLayers = () => cell().layers.filter((k) => cell().recs[k].state === 'in');

  // ---------- kural motoru ----------
  /** Hamle kurallara uyuyor mu? { ok } | { full } | { viol: ['katman' | 'tur' | 'gorev'], eksik?, neden? } */
  function check(key) {
    const def = CELLS[cur];
    const S = STRUCT[key];
    if (!S) return { viol: ['gorev'] };
    if (placed.includes(key)) return { full: true };
    if (!def.yapilar.includes(key)) {
      // hücreye ait değil: zarla çevrili organel ya da serbest DNA ise ölçüt hücrenin türüdür, değilse görev
      if (def.tip === 'prokaryot' && S.zarli) return { viol: ['tur'], neden: 'zarli' };
      if (def.tip === 'okaryot' && (key === 'nukleoit' || key === 'plazmit')) return { viol: ['tur'], neden: 'serbest' };
      return { viol: ['gorev'] };
    }
    const eksik = needOf(key).find((k) => !placed.includes(k));
    if (eksik) return { viol: ['katman'], eksik };
    return { ok: true };
  }
  /** Kurallara uygun sıradaki hamle; hücre tamamsa null. */
  function nextMove() {
    const key = CELLS[cur].yapilar.find((k) => !placed.includes(k));
    return key ? { key } : null;
  }

  // ---------- yerleştirme ----------
  const fromLocal = (rec, world) => cell().g.worldToLocal(world.clone());
  function reveal(rec, fromWorld, dur) {
    tw.kill(rec.obj.position);
    tw.kill(rec.obj.scale);
    tw.kill(rec.obj.rotation);
    rec.obj.rotation.set(0, 0, 0);
    rec.obj.visible = true;
    if (fromWorld && dur > 0) {
      rec.obj.position.copy(fromLocal(rec, fromWorld));
      rec.obj.scale.setScalar(0.1);
      tw.to(rec.obj.position, { x: rec.home.x, y: rec.home.y, z: rec.home.z }, { dur, ease: tw.ease.cubicOut });
      tw.to(rec.obj.scale, { x: 1, y: 1, z: 1 }, { dur: dur * 1.15, ease: tw.ease.backOut });
    } else {
      rec.obj.position.copy(rec.home);
      rec.obj.scale.setScalar(1);
    }
  }
  function conceal(rec) {
    tw.kill(rec.obj.position);
    tw.kill(rec.obj.scale);
    tw.kill(rec.obj.rotation);
    rec.obj.visible = false;
    rec.obj.scale.setScalar(1);
    rec.obj.rotation.set(0, 0, 0);
    rec.obj.position.copy(rec.home);
    rec.state = 'out';
    for (const m of rec.mats) m.userData.u.uFlashK.value = 0;
    if (rec.jelly) {
      rec.jelly.emissive.set(Pal.jelly.color);
      rec.jelly.emissiveIntensity = Pal.jelly.glow;
    }
    if (rec.lidG) {
      tw.kill(rec.lidT);
      tw.kill(rec.hv);
      rec.lidT.v = 0;
      rec.hv.v = 0;
      rec.lidG.visible = false;
    }
    if (rec.top) rec.top.visible = false;
  }
  const lidTarget = () => {
    const n = placedLayers().length;
    return peelNow == null ? (open ? n : 0) : Math.min(peelNow, n);
  };
  /** Yapıyı yerine koyar (kural denetimi yapmaz). Parça verilen noktadan uçarak gelir. */
  function put(key, fromWorld = null, dur = 0.5) {
    const rec = cell().all[key];
    if (!rec || rec.state === 'in') return null;
    if (rec.state === 'wrong') conceal(rec);
    rec.state = 'in';
    if (rec.own) placed.push(key);
    reveal(rec, fromWorld, dur);
    if (rec.top) rec.top.visible = true;
    if (rec.lidG && rec.own) {
      // yeni katman önce bütün görünür; kesit açıksa kapağı kısa süre sonra kalkar
      const i = placedLayers().indexOf(key);
      const off = i < lidTarget();
      tw.kill(rec.lidT);
      tw.kill(rec.hv);
      rec.hv.v = 0;
      if (dur > 0 && fromWorld) {
        rec.lidT.v = 0;
        if (off) tw.to(rec.lidT, { v: 1 }, { dur: 0.7, delay: dur + 0.32, ease: tw.ease.cubicInOut, scope: 'lid' });
      } else {
        rec.lidT.v = off ? 1 : 0;
      }
    }
    refresh();
    return rec;
  }
  function remove(key) {
    const rec = cell().all[key];
    if (!rec || rec.state === 'out') return;
    conceal(rec);
    placed = placed.filter((k) => k !== key);
    refresh();
  }
  function clear() {
    tw.clearScope('lid');
    for (const key in cell().all) conceal(cell().all[key]);
    placed = [];
    refresh();
  }
  /** Geçerli hücreyi kurallara uygun ilk n yapıyla kurar. */
  function fillTo(n) {
    clear();
    const list = CELLS[cur].yapilar;
    for (let i = 0; i < Math.min(n, list.length); i++) put(list[i], null, 0);
  }
  /** Hücreyi değiştirir; yeni hücre boş gelir. */
  function setCell(id, { keep = false } = {}) {
    if (!cells[id]) return;
    if (id === cur && cells[id].g.visible) {
      if (!keep) clear();
      return;
    }
    for (const k of CELL_KEYS) {
      for (const key in cells[k].all) conceal(cells[k].all[key]);
      cells[k].g.visible = k === id;
    }
    cur = id;
    placed = [];
    peelNow = null;
    tw.kill(cells[id].g.scale);
    tw.fromTo(cells[id].g.scale, { x: 0.94, y: 0.94, z: 0.94 }, { x: 1, y: 1, z: 1 }, { dur: 0.4, ease: tw.ease.backOut });
    buildGauge(CELLS[id].yapilar.length);
    blob.scale.set(cells[id].shadow[0], cells[id].shadow[1], 1);
    refresh();
  }
  /** Sınama ve test soruları için: kurallara bakmadan verilen yapıları gösterir. */
  function setup({ cell: id, list = [], open: o = true, peel = null }) {
    setCell(id);
    clear();
    open = o;
    peelNow = peel;
    for (const key of list) put(key, null, 0);
    setPeel(peel, { instant: true });
  }

  // ---------- kural dışı deneme ----------
  function tint(rec, hex, k) {
    for (const m of rec.mats) {
      m.userData.u.uFlash.value.set(hex);
      tw.kill(m.userData.u.uFlashK);
      m.userData.u.uFlashK.value = k;
    }
    if (rec.jelly) {
      rec.jelly.emissive.set(k ? hex : Pal.jelly.color);
      rec.jelly.emissiveIntensity = k ? 0.55 : Pal.jelly.glow;
    }
  }
  /** Kurala aykırı yapıyı kısa süreliğine yerine koyar; sonucu modelde görünür. */
  function tryWrong(key, fromWorld, res, dur = 0.5) {
    const rec = cell().all[key];
    if (!rec || rec.state !== 'out') return null;
    rec.state = 'wrong';
    reveal(rec, fromWorld, dur);
    tint(rec, Pal.no, 0.34);
    // yapı yerine vardıktan sonra kuralın sonucu görünür (aynı özelliğe yeni bir geçiş eskisini keseceği için beklenir)
    tw.after(dur * 1.15 + 0.1, () => {
      if (rec.state !== 'wrong') return;
      if (res.viol.includes('katman') && rec.kind === 'jelly') {
        // saracak zar yok: sitoplazma bir arada duramaz, kaideye yayılır
        tw.to(rec.obj.scale, { x: 1.2, y: 0.28, z: 1.2 }, { dur: 0.9, ease: tw.ease.quadInOut, scope: 'wrong' });
        tw.to(rec.obj.position, { y: rec.home.y - cell().depth * 0.3 }, { dur: 0.9, ease: tw.ease.quadInOut, scope: 'wrong' });
      } else if (res.viol.includes('katman') && rec.kind === 'solid' && STRUCT[key].tur === 'ic') {
        // içinde duracağı sitoplazma yok: yapı kabın dibine doğru düşer
        tw.to(rec.obj.position, { y: rec.home.y - 0.2 }, { dur: 0.5, ease: tw.ease.quadIn, scope: 'wrong' });
      } else {
        tw.fromTo(rec.obj.rotation, { z: 0.06 }, { z: 0 }, { dur: 0.9, ease: tw.ease.elasticOut, scope: 'wrong' });
      }
    }, 'wrong');
    return rec;
  }
  /** Kural dışı yapıyı verilen noktaya geri yollar ve kaldırır. */
  function returnWrong(rec, toWorld, dur = 0.4) {
    if (!rec || rec.state !== 'wrong') return;
    tw.clearScope('wrong');
    const to = toWorld ? fromLocal(rec, toWorld) : rec.obj.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    tw.to(rec.obj.position, { x: to.x, y: to.y, z: to.z }, { dur, ease: tw.ease.quadIn });
    tw.to(rec.obj.scale, { x: 0.08, y: 0.08, z: 0.08 }, { dur, ease: tw.ease.quadIn, onDone: () => rec.state === 'wrong' && conceal(rec) });
  }
  /** Yerindeki bir yapıyı yukarı doğru çıkarıp kaldırır (testte fazladan konmuş yapı). */
  function eject(key, dur = 0.5) {
    const rec = cell().all[key];
    if (!rec || rec.state === 'out') return;
    placed = placed.filter((k) => k !== key);
    rec.state = 'wrong';
    returnWrong(rec, null, dur);
    tw.after(dur + 0.02, refresh);
  }
  /** Zaten yerinde olan yapı yeniden denenince hafifçe sarsılır. */
  function bounce(key) {
    const rec = cell().all[key];
    if (!rec || rec.state !== 'in') return;
    tw.fromTo(rec.obj.scale, { x: 1.08, y: 0.9, z: 1.08 }, { x: 1, y: 1, z: 1 }, { dur: 0.5, ease: tw.ease.elasticOut });
  }

  // ---------- kapaklar ----------
  /**
   * Kapak düzeyi: p katman dıştan içe açılır. p null ise kesit ayarı (open) belirler.
   * hover: açılan kapaklar kaybolmaz, üst üste havada durur (katmanları göstermek için).
   */
  function setPeel(p, { hover = false, instant = false, stagger = 0.22, dur = 0.7 } = {}) {
    const L = placedLayers();
    const n = L.length;
    peelNow = p == null ? null : Math.max(0, Math.min(n, p));
    const target = lidTarget();
    L.forEach((key, i) => {
      const rec = cell().recs[key];
      const want = i < target ? 1 : 0;
      tw.kill(rec.lidT);
      tw.kill(rec.hv);
      if (want && hover) {
        rec.hoverH = G.HOVER_0 + (target - 1 - i) * G.HOVER_STEP;
        rec.hoverOp = rec.kind === 'jelly' ? 1 : Pal.lid[key] || 0.85;
      }
      const hv = want ? (hover ? 1 : 0) : rec.hv.v;
      if (instant) {
        rec.lidT.v = want;
        rec.hv.v = want ? hv : 0;
      } else {
        const delay = (want ? i : n - 1 - i) * stagger;
        tw.to(rec.lidT, { v: want }, { dur, delay, ease: tw.ease.cubicInOut, scope: 'lid', onDone: () => !want && (rec.hv.v = 0) });
        if (want) tw.to(rec.hv, { v: hv }, { dur: 0.5, delay: rec.lidT.v > 0.5 ? 0 : delay, ease: tw.ease.cubicInOut, scope: 'lid' });
      }
    });
    updateLids();
  }
  function setOpen(on, opts = {}) {
    open = !!on;
    setPeel(null, opts);
  }
  function updateLids() {
    const c = cell();
    for (const key of c.layers) {
      const rec = c.recs[key];
      const t = rec.lidT.v;
      const k = t * t * (3 - 2 * t);
      const h = rec.hv.v; // 0: kapak yükselirken kaybolur, 1: havada durur
      const op = (1 - smooth(0.25, 0.95, t)) * (1 - h) + (1 + (rec.hoverOp - 1) * k) * h;
      rec.lidG.position.y = k * (G.LID_RISE * (1 - h) + rec.hoverH * h);
      rec.lidG.visible = rec.state === 'in' && op > 0.012;
      if (rec.kind === 'jelly') {
        rec.lidMat.opacity = Pal.jelly.lid * op;
      } else {
        rec.lidMat.opacity = op;
        rec.lidMat.depthWrite = op > 0.97;
      }
    }
  }

  // ---------- vurgu ve ışıltı ----------
  /** keys içindekiler parlar, ötekiler solar; null ise hepsi olağan görünür. */
  function highlight(keys) {
    const c = cell();
    for (const key in c.all) {
      const rec = c.all[key];
      const on = !!keys && keys.includes(key);
      rec.hiT = on ? 1 : 0;
      rec.dimT = keys && !on ? (rec.kind === 'solid' ? 0.4 : 0.72) : 1;
    }
  }
  const ringGeo = new THREE.RingGeometry(0.9, 1, 56);
  /** Yapının çevresinde, jölenin yüzeyinde yayılan halka; doğru hamlede sevimli bir esneme. */
  function burst(key, ok = true) {
    const rec = cell().all[key];
    if (!rec) return;
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: ok ? Pal.ok : Pal.no, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, depthTest: false, toneMapped: false }));
    ring.rotation.x = -PI / 2;
    const wide = rec.kind !== 'solid';
    ring.position.set(wide ? 0 : rec.home.x, 0.03, wide ? 0 : rec.home.z);
    ring.renderOrder = 9;
    const r0 = wide ? cell().reach * 0.72 : 0.16;
    cell().g.add(ring);
    tw.fromTo(ring.scale, { x: r0, y: r0, z: r0 }, { x: r0 + 0.34, y: r0 + 0.34, z: r0 + 0.34 }, { dur: 0.65, ease: tw.ease.quadOut });
    tw.to(ring.material, { opacity: 0 }, {
      dur: 0.65,
      ease: tw.ease.quadIn,
      onDone: () => {
        ring.parent && ring.parent.remove(ring);
        ring.material.dispose();
      },
    });
    if (ok && rec.state === 'in') {
      for (const m of rec.mats) {
        m.userData.u.uFlash.value.set(Pal.flash);
        tw.fromTo(m.userData.u.uFlashK, { value: 0.5 }, { value: 0 }, { dur: 0.6 });
      }
    }
  }
  /** Hücre tamamlanınca kaidede yayılan ışıltı. */
  function shimmer() {
    if (tw.isQuick()) return;
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: Pal.shimmer, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    ring.rotation.x = -PI / 2;
    ring.position.y = PODIUM_TOP + 0.01;
    group.add(ring);
    tw.fromTo(ring.scale, { x: 0.9, y: 0.9, z: 0.9 }, { x: 2.0, y: 2.0, z: 2.0 }, { dur: 1.0, ease: tw.ease.cubicOut });
    tw.to(ring.material, { opacity: 0 }, {
      dur: 1.0,
      onDone: () => {
        group.remove(ring);
        ring.material.dispose();
      },
    });
  }
  /** Sürüklenen yapı hücrenin üzerindeyken hücre hafifçe parlar. */
  function hover(on) {
    hoverOn = !!on;
  }

  // ---------- konumlar ----------
  const tmp = new THREE.Vector3();
  /**
   * Etiketin bağlanacağı yer: { parent, pos }. Katmanlarda kâsenin ön kenarı, iç yapılarda yapının üstü;
   * where 'lid' ise havada duran kapağın sağ yanı (etiket kapakla birlikte yükselir).
   */
  function labelHost(key, where = 'top') {
    const c = cell();
    const rec = c.all[key];
    const pos = new THREE.Vector3();
    if (!rec) return { parent: c.g, pos };
    const bb = rec.obj.geometry.boundingBox;
    if (where === 'lid' && rec.lidG && rec.own) {
      // küçük ekranda kapakların arası etiket boyundan dardır: adlar bir sağa bir sola yazılır
      const v = ctx.view;
      const ppu = Math.min((v.x1 - v.x0) / VIEWS.tall.box[0], (v.y1 - v.y0) / VIEWS.tall.box[1]);
      const side = G.HOVER_STEP * ppu * 0.8 < 34 && placedLayers().indexOf(key) % 2 ? -1 : 1;
      pos.set(side * bb.max.x * 0.9, rec.kind === 'jelly' ? 0.1 : -bb.min.y * 0.42, bb.max.z * 0.36);
      return { parent: rec.lidG, pos };
    }
    if (rec.kind !== 'solid') pos.set(rec.kind === 'jelly' ? bb.max.x * 0.42 : 0, 0.07, rec.home.z + bb.max.z * (rec.kind === 'jelly' ? 0.5 : 1) - 0.02);
    else pos.set(rec.home.x, rec.home.y + bb.max.y + 0.08, rec.home.z);
    return { parent: c.g, pos };
  }
  /** Yapının üstündeki dünya noktası. */
  function anchor(key) {
    const h = labelHost(key);
    return h.parent.localToWorld(h.pos);
  }
  /** Hücrenin kendi eksenlerindeki bir noktanın dünyadaki yeri. */
  const point = (x, y, z) => cell().g.localToWorld(new THREE.Vector3(x, y, z));
  /** Dışarı gönderilen bir proteinin durakları (yalnızca ribozomu ve Golgi aygıtı olan hücrelerde). */
  function route() {
    const c = cell();
    if (!c.route) return null;
    return c.route.map((s) => ({ key: s.key, at: point(...s.p) }));
  }
  /** Hücrenin ekrandaki yeri: sürüklenen yapının bırakılabileceği daire. */
  function screenTarget() {
    cell().g.getWorldPosition(tmp);
    tmp.y -= cell().depth * 0.25;
    const [x, y] = ctx.toScreen(tmp);
    const right = new THREE.Vector3().setFromMatrixColumn(ctx.camera.matrixWorld, 0);
    const [x2] = ctx.toScreen(tmp.clone().addScaledVector(right, cell().reach));
    return { x, y, r: Math.abs(x2 - x) };
  }
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane();
  /** Ekran noktasının, hücrenin önünden geçen düzlemdeki karşılığı (yapı oradan uçarak gelir). */
  function worldAt(clientX, clientY) {
    const rect = ctx.renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1), ctx.camera);
    const dir = ctx.camera.getWorldDirection(new THREE.Vector3());
    cell().g.getWorldPosition(tmp);
    plane.setFromNormalAndCoplanarPoint(dir.negate(), tmp);
    const hit = new THREE.Vector3();
    return ray.ray.intersectPlane(plane, hit) ? hit : tmp.clone();
  }

  // ---------- görev halkası ve ışık ----------
  function refresh() {
    const c = cell();
    c.ghost.visible = placed.length === 0 && !Object.values(c.all).some((r) => r.state !== 'out');
    arcs.forEach((a, i) => (a.userData.on = i < placed.length));
    if (env) env.setEnergy(placed.length / Math.max(1, arcs.length), alertOn);
    updateLids();
  }
  /** Kural ihlalinde görev halkası ve kaidenin ışığı kızarır. */
  function setAlert(on) {
    alertOn = !!on;
    if (env) env.setEnergy(placed.length / Math.max(1, arcs.length), alertOn);
  }

  // ---------- dokunma ----------
  for (const id of CELL_KEYS) {
    const c = cells[id];
    const live = (rec) => () => cur === id && rec.state !== 'out';
    for (const key in c.all) {
      const rec = c.all[key];
      // jöle yarı saydamdır: önde olsa bile içindeki yapıya dokunulmuş sayılır
      ctx.pick(rec.obj, () => api.onTap && api.onTap(key), { when: live(rec), soft: rec.kind === 'jelly', deep: rec.kind === 'solid' && STRUCT[key].tur === 'ic' });
      if (rec.lidG && rec.own) ctx.pick(rec.lidG, () => api.onTap && api.onTap(key), { when: live(rec), soft: rec.kind === 'jelly' });
    }
    // hücrenin çevresini de kapsayan görünmez alan: seçili yapı buraya dokunularak yerleştirilir
    const zone = new THREE.Mesh(new THREE.CylinderGeometry(c.reach * 0.92, c.reach * 0.92, c.depth + 0.5, 28), new THREE.MeshBasicMaterial({ visible: false }));
    zone.position.y = -c.depth / 2 + 0.25;
    c.g.add(zone);
    ctx.pick(zone, () => api.onTap && api.onTap(null), { when: () => cur === id, fallback: true });
  }

  // ---------- yapı küçük resimleri (raftaki düğmeler için) ----------
  const thumbs = {};
  function renderThumbs() {
    const S = 168;
    const rt = new THREE.WebGLRenderTarget(S, S, { depthBuffer: true });
    const scene = new THREE.Scene();
    scene.environment = ctx.scene.environment;
    scene.environmentIntensity = 0.7;
    const hemi = new THREE.HemisphereLight(0xffffff, 0x9a98b0, 1.25);
    const key = new THREE.DirectionalLight(0xfff6ea, 2.3);
    key.position.set(2.6, 6.2, 5.2);
    scene.add(hemi, key);
    const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 50);
    const mat = ceramic();
    mat.userData.u.uGlow.value = 0.1;
    const jel = jelly(0.82);
    const make = {
      kapsul: () => P.prep(P.capsuleBowl(0.3, 0.26, 0.07, 24), C.kapsul),
      duvar: () => P.prep(P.hexTray(0.5, 0.085, 0.24, { round: 0.05, stubs: 0.12 }), C.duvar),
      zar: () => P.prep(P.ellipsoidBowl(0.5, 0.3, 0.04, 40), C.zar),
      sito: () => P.ellipsoidFill(0.5, 0.3, 40),
      nukleoit: () => P.nucleoid(C.nukleoit, { X: 0.36, Z: 0.13, r: 0.026 }),
      plazmit: () => P.plasmids(C.plazmit, [[0, 0, 0, 0.5]]),
      ribozom: () => P.ribosomes(C.ribozom, [[0, 0, 0], [0.11, 0.02, 0.03], [-0.1, 0.01, 0.05], [0.03, 0.01, 0.12], [-0.04, 0, -0.1], [0.12, 0, -0.09], [-0.13, 0.02, -0.06]], 0.034),
      kamci: () => P.flagella(C.kamci, [[[-0.5, 0, 0], [-0.3, 0.09, 0.05], [-0.1, -0.09, 0], [0.1, 0.09, -0.05], [0.3, -0.09, 0], [0.5, 0, 0.04]]], 0.03),
      pilus: () => P.pili(C.pilus, 0.3, 0.12, { count: 110, len: 0.24, seed: 4 }).upper,
      cekirdek: () => P.place(P.nucleus(0.34, C.cekirdek), { r: [0, 1.0, 0] }),
      er: () => P.er(C.er, { r0: 0.3, dr: 0.1, n: 3, a0: -0.85, a1: 0.85, h: 0.2 }),
      golgi: () => P.golgi(C.golgi),
      mito: () => P.mitochondrion(C.mito, true),
      lizozom: () => P.beads([[0, 0, 0, 0.1], [0.19, -0.02, 0.06, 0.075], [-0.16, -0.02, 0.1, 0.066]], C.lizozom, 20),
      sentrozom: () => P.centrosome(C.sentrozom),
      koful: () => P.beads([[0, 0, 0, 0.13], [0.2, -0.03, 0.08, 0.085]], C.koful.body, 24),
      kloroplast: () => P.chloroplast(C.kloroplast, true),
    };
    const buf = new Uint8Array(S * S * 4);
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const g2 = cv.getContext('2d');
    const img = g2.createImageData(S, S);
    const toSRGB = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      const v = i / 255;
      toSRGB[i] = Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
    }
    const keepColor = ctx.renderer.getClearColor(new THREE.Color());
    const keepAlpha = ctx.renderer.getClearAlpha();
    const keepTarget = ctx.renderer.getRenderTarget();
    ctx.renderer.setRenderTarget(rt);
    ctx.renderer.setClearColor(0x000000, 0);
    for (const key of STRUCT_KEYS) {
      const geo = make[key]();
      P.center(geo);
      const mesh = new THREE.Mesh(geo, key === 'sito' ? jel : mat);
      scene.add(mesh);
      const r = geo.boundingSphere.radius;
      const dir = new THREE.Vector3(0.5, 0.72, 1).normalize();
      cam.position.copy(dir.multiplyScalar((r / Math.sin((cam.fov * PI) / 360)) * 1.04));
      cam.lookAt(0, 0, 0);
      ctx.renderer.clear();
      ctx.renderer.render(scene, cam);
      ctx.renderer.readRenderTargetPixels(rt, 0, 0, S, S, buf);
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const s = ((S - 1 - y) * S + x) * 4;
          const d = (y * S + x) * 4;
          const a = buf[s + 3];
          // çizici renkleri saydamlıkla çarpılmış ve doğrusal verir
          const k = a ? 255 / a : 0;
          img.data[d] = toSRGB[Math.min(255, Math.round(buf[s] * k))];
          img.data[d + 1] = toSRGB[Math.min(255, Math.round(buf[s + 1] * k))];
          img.data[d + 2] = toSRGB[Math.min(255, Math.round(buf[s + 2] * k))];
          img.data[d + 3] = a;
        }
      }
      g2.putImageData(img, 0, 0);
      thumbs[key] = cv.toDataURL('image/png');
      scene.remove(mesh);
      geo.dispose();
    }
    ctx.renderer.setRenderTarget(keepTarget);
    ctx.renderer.setClearColor(keepColor, keepAlpha);
    rt.dispose();
    mat.dispose();
    jel.dispose();
  }
  try {
    renderThumbs();
  } catch (e) {
    console.warn('Küçük resimler çizilemedi', e);
  }

  // ---------- görünüm ----------
  function setTheme(name) {
    Pal = PALETTES[name].cell;
    for (const id of CELL_KEYS) {
      const c = cells[id];
      for (const key in c.all) {
        const rec = c.all[key];
        if (rec.jelly) {
          for (const m of [rec.jelly, rec.lidMat]) {
            m.color.set(Pal.jelly.color);
            m.userData.edge.set(Pal.jelly.edge);
          }
          if (rec.state !== 'wrong') {
            rec.jelly.emissive.set(Pal.jelly.color);
            rec.jelly.emissiveIntensity = Pal.jelly.glow;
          }
          rec.jelly.opacity = Pal.jelly.opacity;
          rec.lidMat.emissive.set(Pal.jelly.color);
          rec.lidMat.emissiveIntensity = Pal.jelly.glow;
        } else if (rec.kind === 'layer') {
          rec.hoverOp = Pal.lid[key] || 0.85;
        }
        if (rec.state === 'wrong') tint(rec, Pal.no, 0.34);
      }
      c.ghost.material.color.set(Pal.ghost.color);
      c.ghost.material.opacity = Pal.ghost.opacity;
    }
    blob.material.color.set(Pal.blob.color);
    blob.material.opacity = Pal.blob.opacity;
    update(0); // kendi ışıkları ve halka renkleri ilk karede yeni görünümle çizilsin
  }

  const cOn = new THREE.Color();
  const cOff = new THREE.Color();
  function update(dt) {
    clock += dt;
    const c = cell();
    const lerp = Math.min(1, dt * 7) || (dt === 0 ? 1 : 0);
    const pulse = 0.78 + 0.22 * Math.sin(clock * 4.2);
    for (const key in c.all) {
      const rec = c.all[key];
      if (rec.state === 'out') continue;
      rec.hi += (rec.hiT - rec.hi) * lerp;
      rec.dim += (rec.dimT - rec.dim) * lerp;
      for (const m of rec.mats) {
        m.color.setScalar(rec.dim);
        m.userData.u.uGlow.value = Pal.glow + rec.hi * Pal.hi * pulse + (hoverOn ? 0.06 : 0);
      }
      if (rec.lidMat && rec.kind === 'layer') {
        rec.lidMat.color.setScalar(rec.dim);
        rec.lidMat.userData.u.uGlow.value = Pal.glow + rec.hi * Pal.hi * pulse;
      }
    }
    updateLids();
    // görev halkası
    cOn.set(alertOn ? Pal.gauge.alert : Pal.gauge.on);
    cOff.set(alertOn ? Pal.gauge.alert : Pal.gauge.off);
    for (const a of arcs) {
      a.userData.k += ((a.userData.on ? 1 : 0) - a.userData.k) * lerp;
      a.material.color.copy(cOff).lerp(cOn, a.userData.k);
      a.material.opacity = Pal.gauge.offOpacity + (1 - Pal.gauge.offOpacity) * a.userData.k;
    }
    c.ghost.material.opacity = Pal.ghost.opacity * (hoverOn ? 2.4 : 1 + 0.25 * Math.sin(clock * 2));
  }

  setCell(cur);

  return Object.assign(api, {
    group,
    cells,
    thumbs,
    // durum ve kural motoru
    cellId: () => cur,
    setCell,
    count,
    has,
    config,
    check,
    nextMove,
    put,
    remove,
    clear,
    fillTo,
    setup,
    tryWrong,
    returnWrong,
    bounce,
    // kapaklar
    setPeel,
    setOpen,
    isOpen: () => open,
    peel: () => lidTarget(),
    layers: placedLayers,
    // görsel yardımcılar
    highlight,
    burst,
    shimmer,
    hover,
    anchor,
    labelHost,
    point,
    route,
    eject,
    screenTarget,
    worldAt,
    setAlert,
    setLayout() {},
    setTheme,
    update,
  });
}
