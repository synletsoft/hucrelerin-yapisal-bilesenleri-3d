// Katmanlı hücre maketi: bakteri, hayvan hücresi ve bitki hücresi. Her sınır katmanı bir kâse ve bir
// kapaktır; kâsenin içinde sitoplazma jölesi ve yapılar durur. Kapaklar dıştan içe açılır, içten dışa kapanır.
// Kural denetimi (katman düzeni, prokaryot–ökaryot ayrımı, yapı–görev ilişkisi) de buradadır: check ve nextMove.
import * as THREE from '../vendor/three.bundle.min.js';
import * as tw from '../core/tween.js';
import { CELLS, CELL_KEYS, STRUCT, STRUCT_KEYS } from '../data/cells.js';
import * as P from './parts.js';
import { softDotTexture, PODIUM_TOP } from './environment.js';
import { COLORS as C, PALETTES } from './palette.js';
import { makeEukaryote } from './astra/eukaryote.js';
import { makeBacterium, BACT } from './astra/bacterium.js';
import { createOrganelles } from './astra/organelles.js';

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
  // Hücre gövdeleri, kapakları ve organeller Astra hücre atlası paketinin kaynak kodundan gelir (astra/).
  // Pakette bulunmayan yapılar (hayvanda lizozom, sentrozom, küçük kofullar; bakteride plazmit) ve
  // yanlış denemelerde görünen yabancı yapılar, aynı ölçek ve renk diliyle parts.js içinde çizilir.
  const base = { state: 'out', hi: 0, hiT: 0, dim: 1, dimT: 1 };
  const org = createOrganelles({ cheap });

  /** Malzemeye oyunun parlama ve kısa vurgu değişkenlerini ekler (rengi korunur). */
  function patch(m) {
    if (!m.userData.base) m.userData.base = m.color.clone();
    if (m.userData.u) return m;
    const u = { uGlow: { value: Pal.glow }, uFlash: { value: new THREE.Color(0xffffff) }, uFlashK: { value: 0 } };
    m.userData.u = u;
    m.userData.base = m.color.clone();
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uGlow; uniform vec3 uFlash; uniform float uFlashK;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGlow;')
        .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uFlash, uFlashK);\n#include <opaque_fragment>');
    };
    return m;
  }
  const own = (m) => patch(m.userData.u ? m : m.clone());
  const tmpBox = new THREE.Box3();
  /**
   * Bir ya da birkaç nesneyi tek yapı yapar: nesneler, ortak sınır kutusunun ortasındaki bir pivotun
   * altına alınır (yapı uçarak gelirken kendi ortasında büyür). Konumlar parent uzayındadır.
   */
  function wrap(key, objs, { kind = 'solid', own: mine = true, parent }) {
    parent.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(parent.matrixWorld).invert();
    const box = new THREE.Box3();
    for (const o of objs) {
      if (o.parent !== parent) parent.add(o);
      o.updateMatrixWorld(true);
      tmpBox.setFromObject(o, true).applyMatrix4(inv);
      box.union(tmpBox);
    }
    const c = box.getCenter(new THREE.Vector3());
    const pivot = new THREE.Group();
    pivot.name = key;
    pivot.position.copy(c);
    parent.add(pivot);
    for (const o of objs) {
      o.position.sub(c);
      pivot.add(o);
    }
    const mats = [];
    pivot.traverse((n) => {
      if (!n.isMesh) return;
      n.material = own(n.material);
      mats.push(n.material);
    });
    pivot.visible = false;
    const bb = box.clone().translate(c.clone().negate());
    return { ...base, key, own: mine, kind, obj: pivot, home: c.clone(), mats, bb };
  }
  /** Katmanın kapağı: kapak kendi yerinde durur; kalkarken ve havada dururken lidG taşınır. */
  function lid(rec, mesh, parent) {
    const lidG = new THREE.Group();
    parent.add(lidG);
    lidG.add(mesh);
    mesh.material = own(mesh.material);
    mesh.material.transparent = true;
    parent.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(parent.matrixWorld).invert();
    const lidBB = new THREE.Box3().setFromObject(mesh, true).applyMatrix4(inv);
    lidG.visible = false;
    return Object.assign(rec, { lidG, lidMat: mesh.material, lidBase: mesh.userData.baseOpacity ?? 1, lidBB, lidT: { v: 0 }, hv: { v: 0 }, hoverH: 0, hoverOp: 1 });
  }
  /** parts.js geometrisinden, oyunun seramik malzemesiyle tek parçalı yapı. */
  function piece(geo, { at = [0, 0, 0], s = 1, r = 0, extra = null } = {}) {
    const m = new THREE.Mesh(geo, ceramic(extra || {}));
    m.position.set(...at);
    m.scale.setScalar(s);
    m.rotation.y = r;
    return m;
  }
  const placeOrg = (obj, at, s = 1, r = 0) => {
    obj.position.set(...at);
    obj.scale.setScalar(s);
    obj.rotation.y = r;
    return obj;
  };
  /** Bir halkanın üstünden düzgün dağıtılmış küçük küreler (lizozom, koful). */
  const dots = (list, hex, seg = 18) => P.beads(list, hex, seg);

  // ---------- üç hücre ----------
  function buildEukaryote(id) {
    const plant = id === 'bitki';
    const s = 0.8;
    const M = makeEukaryote({ cheap, cell: plant ? 'plant' : 'animal' });
    const root = M.root;
    const Y = M.plane; // kesit düzlemi (sitoplazmanın yüzü)
    const top = plant ? 0.775 : 0.751; // dış katmanın ağzı
    root.scale.setScalar(s);
    root.position.y = -top * s; // ağız oyunun sıfır düzleminde
    root.updateMatrixWorld(true);
    const r = {};
    const w = {};
    const L = (key, part, kind = 'layer') => lid(wrap(key, M.items[part], { kind, parent: root }), M.covers[part], root);
    if (plant) r.duvar = L('duvar', 'wall');
    r.zar = L('zar', 'membrane');
    r.sito = L('sito', 'cytoplasm', 'jelly');
    r.cekirdek = wrap('cekirdek', M.items.nucleus, { parent: root });
    r.er = wrap('er', M.items.er, { parent: root });
    r.golgi = wrap('golgi', M.items.golgi, { parent: root });
    r.mito = wrap('mito', M.items.mito, { parent: root });
    r.ribozom = wrap('ribozom', M.items.ribosome, { parent: root });
    if (plant) {
      r.kloroplast = wrap('kloroplast', M.items.chloroplast, { parent: root });
      r.koful = wrap('koful', M.items.vacuole, { parent: root });
      w.sentrozom = wrap('sentrozom', [piece(P.centrosome(C.sentrozom), { at: [0.25, Y + 0.02, 0.55], s: 1.25, r: 0.5 })], { own: false, parent: root });
      w.kapsul = wrap('kapsul', [piece(P.prep(P.hexTray(1.86, 0.13, 1.08, { round: 0.2 }), C.kapsul), { at: [0, top + 0.06, 0] })], { kind: 'layer', own: false, parent: root });
      w.nukleoit = wrap('nukleoit', [piece(P.nucleoid(C.nukleoit, { X: 0.36, Z: 0.13, r: 0.03 }), { at: [0.25, Y + 0.05, 0.55] })], { own: false, parent: root });
    } else {
      // pakette bulunmayan hayvan hücresi yapıları: aynı ölçekte, boş bölgelere
      r.lizozom = wrap('lizozom', [piece(dots([[0.12, Y + 0.05, 1.2, 0.075], [1.3, Y + 0.045, 0.1, 0.07], [0.5, Y + 0.045, -1.28, 0.065], [-1.24, Y + 0.04, 0.32, 0.06]], C.lizozom))], { parent: root });
      r.sentrozom = wrap('sentrozom', [piece(P.centrosome(C.sentrozom), { at: [1.18, Y + 0.02, -0.18], s: 1.25, r: 0.6 })], { parent: root });
      r.koful = wrap('koful', [piece(dots([[-0.32, Y + 0.06, 1.32, 0.1], [0.98, Y + 0.05, 1.02, 0.08], [-0.9, Y + 0.06, -1.1, 0.09]], C.koful.body, 22), { extra: { roughness: 0.08 } })], { parent: root });
      w.duvar = wrap('duvar', [piece(P.prep(P.ellipsoidBowl(1.72, 1.0, 0.13), C.duvar), { at: [0, top + 0.06, 0] })], { kind: 'layer', own: false, parent: root });
      w.kloroplast = wrap('kloroplast', [placeOrg(org.chloroplast(), [0.2, Y, 1.05], 0.97, 0.4)], { own: false, parent: root });
      w.nukleoit = wrap('nukleoit', [piece(P.nucleoid(C.nukleoit, { X: 0.36, Z: 0.13, r: 0.03 }), { at: [0.25, Y + 0.05, 1.05] })], { own: false, parent: root });
    }
    // dışarı verilecek bir proteinin yolu (hayvan hücresi): ribozom, ER, Golgi aygıtı, hücre zarı
    root.updateMatrix();
    const at = (v) => v.clone().applyMatrix4(root.matrix).toArray();
    const route = plant
      ? null
      : [
          { key: 'ribozom', p: at(M.anchors.ribosome) },
          { key: 'er', p: at(M.anchors.er) },
          { key: 'golgi', p: at(M.anchors.golgi) },
          { key: 'zar', p: at(new THREE.Vector3(1.32, top, 0.78)) },
        ];
    const depth = (top - M.base) * s;
    return { root, recs: r, wrongs: w, route, s, depth, reach: (plant ? 1.62 : 1.56) * s, shadow: plant ? [1.5, 1.45] : [1.45, 1.4], hoverStep: plant ? 0.74 : 0.86 };
  }

  function buildBacterium() {
    const s = 0.72;
    const M = makeBacterium({ cheap });
    const root = M.root;
    const body = M.body;
    root.scale.setScalar(s);
    root.position.y = -0.277 * s; // kapsülün ağzı oyunun sıfır düzleminde
    root.updateMatrixWorld(true);
    const Y = BACT.CUT;
    const r = {};
    const w = {};
    const one = (k) => M.parts[k];
    const L = (key, part, kind = 'layer') => lid(wrap(key, one(part), { kind, parent: body }), M.lids[part], body);
    r.kapsul = L('kapsul', 'capsule');
    r.duvar = L('duvar', 'wall');
    r.zar = L('zar', 'membrane');
    r.sito = L('sito', 'cytoplasm', 'jelly');
    r.nukleoit = wrap('nukleoit', one('dna'), { parent: body });
    r.ribozom = wrap('ribozom', one('ribosome'), { parent: body });
    r.pilus = wrap('pilus', one('pilus'), { parent: body });
    r.kamci = wrap('kamci', one('kamci'), { parent: body });
    // pakette bulunmayan plazmitler: sitoplazmanın iki ucunda küçük halkalar
    r.plazmit = wrap('plazmit', [piece(P.plasmids(C.plazmit, [[1.08, Y + 0.035, 0.04, 0.2], [-1.0, Y + 0.035, -0.06, -0.3]]))], { parent: body });
    w.cekirdek = wrap('cekirdek', [placeOrg(org.nucleus(), [0.1, Y, 0], 0.55)], { own: false, parent: body });
    w.mito = wrap('mito', [placeOrg(org.mito(), [-0.45, Y, 0.02], 0.75, 1.4)], { own: false, parent: body });
    w.kloroplast = wrap('kloroplast', [placeOrg(org.chloroplast(), [0.5, Y, 0], 0.75, 1.5)], { own: false, parent: body });
    return { root, recs: r, wrongs: w, route: null, s, depth: (0.277 + BACT.R) * s, reach: 1.45, shadow: [1.9, 1.1], hoverStep: 0.42 };
  }

  const cells = {};
  const builders = { bakteri: buildBacterium, hayvan: () => buildEukaryote('hayvan'), bitki: () => buildEukaryote('bitki') };
  for (const id of CELL_KEYS) {
    const c = builders[id]();
    c.id = id;
    c.g = new THREE.Group();
    c.g.name = id;
    c.g.position.y = PODIUM_TOP + c.depth + G.GAP;
    c.g.visible = false;
    c.g.add(c.root);
    c.layers = CELLS[id].katmanlar; // dıştan içe
    c.all = { ...c.wrongs, ...c.recs };
    for (const key in c.all) {
      const rec = c.all[key];
      rec.cell = id;
      if (rec.lidG && !rec.own) rec.lidG.removeFromParent();
    }
    // kapakların çizim sırası: dıştaki sonra çizilir (yarı saydamken içi doğru görünür)
    c.layers.forEach((key, i) => {
      const rec = c.recs[key];
      rec.lidG.traverse((n) => n.isMesh && (n.renderOrder = 4 + (c.layers.length - i)));
    });
    // hücre boşken yerini gösteren soluk kalıp (ilk yerleşecek katmanın, zarın biçimi)
    const ghostMat = new THREE.MeshBasicMaterial({ color: Pal.ghost.color, transparent: true, opacity: Pal.ghost.opacity, depthWrite: false, toneMapped: false });
    const zr = c.recs.zar;
    c.ghost = zr.obj.clone(true);
    c.ghost.traverse((n) => n.isMesh && ((n.material = ghostMat), (n.renderOrder = 1)));
    c.ghost.material = ghostMat;
    c.ghost.visible = true;
    zr.obj.parent.add(c.ghost);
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
  const fromLocal = (rec, world) => rec.obj.parent.worldToLocal(world.clone());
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
        rec.hoverH = G.HOVER_0 + (target - 1 - i) * cell().hoverStep;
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
      // kapak hücrenin kendi ölçeğindeki uzayda taşınır
      rec.lidG.position.y = (k * (G.LID_RISE * (1 - h) + rec.hoverH * h)) / c.s;
      rec.lidG.visible = rec.state === 'in' && op > 0.012;
      rec.lidMat.opacity = rec.lidBase * op;
      rec.lidMat.depthWrite = rec.lidBase === 1 && op > 0.97;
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
    const bb = rec.bb;
    if (where === 'lid' && rec.lidG && rec.own) {
      // küçük ekranda kapakların arası etiket boyundan dardır: adlar bir sağa bir sola yazılır
      const v = ctx.view;
      const ppu = Math.min((v.x1 - v.x0) / VIEWS.tall.box[0], (v.y1 - v.y0) / VIEWS.tall.box[1]);
      const side = c.hoverStep * ppu * 0.8 < 34 && placedLayers().indexOf(key) % 2 ? -1 : 1;
      const lb = rec.lidBB;
      pos.set(side * lb.max.x * 0.88, (lb.min.y + lb.max.y) / 2, lb.max.z * 0.4);
      return { parent: rec.lidG, pos };
    }
    const lift = 0.08 / c.s;
    if (rec.kind === 'jelly') pos.set(rec.home.x + bb.max.x * 0.42, rec.home.y + bb.max.y + 0.02, rec.home.z + bb.max.z * 0.5);
    else if (rec.kind === 'layer') pos.set(rec.home.x, rec.home.y + bb.max.y, rec.home.z + bb.max.z - 0.02);
    else pos.set(rec.home.x, rec.home.y + bb.max.y + lift, rec.home.z);
    return { parent: rec.obj.parent, pos };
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
    // küçük resimler maketteki yapıların kendisinden çizilir (önce yapının kendi hücresi)
    const source = (key) => {
      for (const id of CELL_KEYS) if (cells[id].recs[key]) return cells[id].recs[key];
      for (const id of CELL_KEYS) if (cells[id].wrongs[key]) return cells[id].wrongs[key];
      return null;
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
    // dağınık yapılar küçük resimde tek örnek ya da küçük bir küme olarak çizilir
    const cluster = {
      ribozom: () => P.ribosomes(C.ribozom, [[0, 0, 0], [0.11, 0.02, 0.03], [-0.1, 0.01, 0.05], [0.03, 0.01, 0.12], [-0.04, 0, -0.1], [0.12, 0, -0.09], [-0.13, 0.02, -0.06]], 0.034),
      lizozom: () => P.beads([[0, 0, 0, 0.1], [0.19, -0.02, 0.06, 0.075], [-0.16, -0.02, 0.1, 0.066]], C.lizozom, 20),
      pilus: () => P.pili(C.pilus, 0.16, 0.05, { count: 60, len: 0.2, seed: 4 }).upper,
      plazmit: () => P.plasmids(C.plazmit, [[0, 0, 0, 0.5], [0.15, 0.02, 0.1, -0.2]]),
    };
    const firstOnly = ['mito', 'kloroplast'];
    for (const key of STRUCT_KEYS) {
      const rec = key === 'koful' ? cells.bitki.recs.koful : source(key);
      if (!rec) continue;
      let mesh = rec.obj.clone(true);
      if (cluster[key]) mesh = new THREE.Mesh(cluster[key](), ceramic());
      else if (firstOnly.includes(key)) {
        const keep = mesh.children[0];
        mesh.clear();
        mesh.add(keep);
      }
      mesh.position.set(0, 0, 0);
      mesh.scale.setScalar(1);
      mesh.rotation.set(0, 0, 0);
      mesh.visible = true;
      mesh.traverse((n) => (n.visible = true));
      if (rec.lidG && key !== 'sito' && !cluster[key]) {
        // katmanın kapağı da çizilir: küçük resimde bütün bir kabuk görünür
        const l = rec.lidG.clone(true);
        l.position.set(-rec.home.x, -rec.home.y, -rec.home.z);
        l.visible = true;
        l.traverse((n) => {
          n.visible = true;
          if (n.isMesh) {
            n.material = n.material.clone();
            n.material.opacity = 0.35;
          }
        });
        mesh.add(l);
      }
      const box = new THREE.Box3().setFromObject(mesh, true);
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      mesh.position.sub(sphere.center);
      scene.add(mesh);
      const r = sphere.radius;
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
    }
    ctx.renderer.setRenderTarget(keepTarget);
    ctx.renderer.setClearColor(keepColor, keepAlpha);
    rt.dispose();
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
        m.color.copy(m.userData.base).multiplyScalar(rec.dim);
        m.userData.u.uGlow.value = Pal.glow + rec.hi * Pal.hi * pulse + (hoverOn ? 0.06 : 0);
      }
      if (rec.lidMat) {
        rec.lidMat.color.copy(rec.lidMat.userData.base).multiplyScalar(rec.dim);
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
