// Hücre yapılarının geometrisi. Hepsi kodla üretilir; doku ve model dosyası kullanılmaz.
// Her işlev, renkleri köşe rengi olarak işlenmiş tek bir geometri döndürür: böylece bir yapı tek
// çizimle çizilir ve bütün seramik parçalar aynı malzemeyi paylaşır.
// Ölçü birimi sahnedeki birimdir (yaklaşık metre). y = 0, hücrenin kesit (kenar) düzlemidir.
import * as THREE from '../vendor/three.bundle.min.js';
import { mergeGeometries, RoundedBoxGeometry } from '../vendor/three.bundle.min.js';

const PI = Math.PI;

/** Tekrarlanabilir rastgele sayı üreteci (yerleşimler her açılışta aynı olsun diye). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paint(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = c.r;
    a[i * 3 + 1] = c.g;
    a[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

/** Geometriyi birleştirmeye hazırlar: dizinsiz, dokusuz, tek renkli. */
export function prep(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  if (g.attributes.uv1) g.deleteAttribute('uv1');
  if (!g.attributes.normal) g.computeVertexNormals();
  return paint(g, hex);
}

/** Geometriyi yerinde döndürür, ölçekler ve taşır. */
export function place(geo, { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), sc));
  return geo;
}

export function join(list) {
  const g = mergeGeometries(list, false);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** Geometriyi kendi merkezine taşır; merkezin eski yerini döndürür (yapının sahnedeki evi). */
export function center(geo) {
  geo.computeBoundingBox();
  const c = geo.boundingBox.getCenter(new THREE.Vector3());
  geo.translate(-c.x, -c.y, -c.z);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return c;
}

/** x ekseni boyunca fasulye gibi büker; normaller de aynı dönüşümle güncellenir. */
function bend(g, k) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    p.setZ(i, p.getZ(i) + k * x * x);
    v.set(n.getX(i) - 2 * k * x * n.getZ(i), n.getY(i), n.getZ(i)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

// ---------- katmanlar: kâse (alt yarı). Kapak, aynı geometrinin x ekseninde yarım tur döndürülmüşüdür ----------

/** Elipsoit kâse. a: yatay yarıçap, b: derinlik, th: kalınlık. Kenarında ince bir pah vardır. */
export function ellipsoidBowl(a, b, th, seg = 72) {
  const N = 20;
  const e = Math.min(0.014, th * 0.3);
  const q = (i, A, B) => {
    const t = (i / N) * (PI / 2);
    return [Math.sin(t) * A, -Math.cos(t) * B];
  };
  const pts = [];
  for (let i = 0; i < N; i++) pts.push(q(i, a, b)); // dış yüz: dipten kenara
  pts.push([a, -e * 1.2], [a - e, 0]);
  const ai = a - th;
  const bi = b - th;
  pts.push([ai + e, 0], [ai, -e * 1.2]);
  for (let i = N - 1; i >= 0; i--) pts.push(q(i, ai, bi)); // iç yüz: kenardan dibe
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)), seg);
}

/** Elipsoit dolgu (sitoplazma): alt yarı ve üstte düz yüz. */
export function ellipsoidFill(a, b, seg = 64) {
  const N = 18;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * (PI / 2);
    pts.push(new THREE.Vector2(Math.sin(t) * a, -Math.cos(t) * b));
  }
  pts.push(new THREE.Vector2(0, 0));
  return new THREE.LatheGeometry(pts, seg);
}

function capsuleProfile(R, L, n = 12) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * (PI / 2);
    pts.push([Math.sin(t) * R, -L - Math.cos(t) * R]);
  }
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * (PI / 2);
    pts.push([Math.cos(t) * R, L + Math.sin(t) * R]);
  }
  return pts;
}
function stadiumPath(path, R, L) {
  path.moveTo(R, -L);
  path.lineTo(R, L);
  path.absarc(0, L, R, 0, PI, false);
  path.lineTo(-R, -L);
  path.absarc(0, -L, R, PI, 2 * PI, false);
}
function stadiumShape(R, L, hole = 0) {
  const s = new THREE.Shape();
  stadiumPath(s, R, L);
  if (hole > 0) {
    const h = new THREE.Path();
    stadiumPath(h, hole, L);
    s.holes.push(h);
  }
  return s;
}
const strip = (g) => {
  const o = g.index ? g.toNonIndexed() : g;
  o.deleteAttribute('uv');
  return o;
};

/** Çubuk biçimli (bakteri) kâse: ekseni x boyunca. R: yarıçap, L: silindir kısmının yarı boyu, th: kalınlık. */
export function capsuleBowl(R, L, th, seg = 40) {
  const outer = capsuleProfile(R, L);
  const inner = capsuleProfile(R - th, L).reverse();
  // eksen çevresinde yarım tur: kesit düzlemi ekseni içerir
  const body = new THREE.LatheGeometry([...outer, ...inner].map(([x, y]) => new THREE.Vector2(x, y)), seg, 0, PI);
  const rim = new THREE.ShapeGeometry(stadiumShape(R, L, R - th), 16);
  rim.rotateY(-PI / 2);
  const g = mergeGeometries([strip(body), strip(rim)], false);
  g.rotateZ(-PI / 2);
  return g;
}

/** Çubuk biçimli dolgu: alt yarı ve üstte düz yüz. */
export function capsuleFill(R, L, seg = 36) {
  const body = new THREE.LatheGeometry(capsuleProfile(R, L).map(([x, y]) => new THREE.Vector2(x, y)), seg, 0, PI);
  const top = new THREE.ShapeGeometry(stadiumShape(R, L), 16);
  top.rotateY(-PI / 2);
  const g = mergeGeometries([strip(body), strip(top)], false);
  g.rotateZ(-PI / 2);
  return g;
}

/** Köşeleri x ekseninde duran altıgen yol: ön ve arka yüz düz kenardır. */
function hexPath(path, R, round) {
  const P = [...Array(6)].map((_, i) => [Math.cos((i * PI) / 3) * R, Math.sin((i * PI) / 3) * R]);
  const k = round / R;
  const toward = (a, b) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const out0 = toward(P[0], P[1]);
  path.moveTo(out0[0], out0[1]);
  for (let i = 1; i <= 6; i++) {
    const c = P[i % 6];
    const inn = toward(c, P[(i + 5) % 6]);
    const out = toward(c, P[(i + 1) % 6]);
    path.lineTo(inn[0], inn[1]);
    path.quadraticCurveTo(c[0], c[1], out[0], out[1]);
  }
}
const SQ = 2 / Math.sqrt(3);

/** Altıgen tepsi (bitki hücresi). R: köşe yarıçapı, th: duvar kalınlığı, depth: derinlik, stubs: komşu duvar çıkıntıları. */
export function hexTray(R, th, depth, { round = 0.12, stubs = 0 } = {}) {
  const e = Math.min(0.012, th * 0.25);
  const ring = new THREE.Shape();
  hexPath(ring, R - e, round);
  const hole = new THREE.Path();
  hexPath(hole, R - th * SQ + e, Math.max(0.03, round - th * 0.6));
  ring.holes.push(hole);
  const opt = { bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelSegments: 2, curveSegments: 5 };
  const walls = new THREE.ExtrudeGeometry(ring, { ...opt, depth: depth - 2 * e });
  walls.translate(0, 0, e);
  const floor = new THREE.Shape();
  hexPath(floor, R - e * 2, round);
  const base = new THREE.ExtrudeGeometry(floor, { bevelEnabled: false, depth: th, curveSegments: 5 });
  const list = [strip(walls), strip(base)];
  for (let i = 0; stubs && i < 6; i++) {
    // komşu hücrelerin duvarı: köşeden dışarı uzanan kısa çıkıntı (doku içindeki tek hücre)
    const a = (i * PI) / 3;
    const box = new RoundedBoxGeometry(stubs, th * 0.92, depth, 3, 0.02);
    box.translate(R + stubs / 2 - 0.05, 0, depth / 2);
    box.rotateZ(a);
    list.push(strip(box));
  }
  const g = mergeGeometries(list, false);
  g.rotateX(-PI / 2);
  g.translate(0, -depth, 0);
  return g;
}

export function hexFill(R, depth, round = 0.08) {
  const s = new THREE.Shape();
  hexPath(s, R, round);
  const g = strip(new THREE.ExtrudeGeometry(s, { bevelEnabled: false, depth, curveSegments: 5 }));
  g.rotateX(-PI / 2);
  g.translate(0, -depth, 0);
  return g;
}

// ---------- organeller ve öteki iç yapılar ----------

/** Çekirdek: gözenekli krem küre; bir çeyreği kesik, içinde çekirdekçik. Kesik çeyrek -x, +z yönündedir. */
export function nucleus(R, C) {
  const parts = [];
  const Ri = R * 0.8;
  parts.push(prep(new THREE.SphereGeometry(R, 44, 12, 0, 2 * PI, PI / 2, PI / 2), C.shell));
  parts.push(prep(new THREE.SphereGeometry(R, 33, 12, PI / 2, 1.5 * PI, 0, PI / 2), C.shell));
  // kesik çeyreğin üç yüzü: dışta kabuk bandı, içte çekirdek sıvısı
  const face = (start, turn) => {
    for (const [g, col] of [
      [new THREE.RingGeometry(Ri, R, 20, 1, start, PI / 2), C.shell],
      [new THREE.CircleGeometry(Ri, 20, start, PI / 2), C.inside],
    ]) {
      turn(g);
      parts.push(prep(g, col));
    }
  };
  face(PI, (g) => g.rotateX(-PI / 2));
  face(PI / 2, () => {});
  face(0, (g) => g.rotateY(-PI / 2));
  parts.push(prep(new THREE.SphereGeometry(R * 0.4, 24, 16), C.nucleolus));
  // gözenekler: yüzeye gömülü yassı noktalar (kesik çeyrekte yok)
  const n = 64;
  const up = new THREE.Vector3(0, 0, 1);
  const d = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    d.set(Math.cos(a) * r, y, Math.sin(a) * r);
    if (d.x < 0.16 && d.z > -0.16 && d.y > -0.16) continue;
    if (d.y < -0.82) continue;
    const g = new THREE.SphereGeometry(R * 0.062, 8, 6);
    g.scale(1, 1, 0.3);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d));
    g.translate(d.x * R * 0.992, d.y * R * 0.992, d.z * R * 0.992);
    parts.push(prep(g, C.pore));
  }
  return join(parts);
}

/**
 * Endoplazmik retikulum: yan yana uzanan, uçlarından birbirine dönen şerit duvarlar (tek parça).
 * Merkezi, saracağı çekirdeğin merkezidir. a0..a1: yayın açı aralığı (0 = +x, pozitif = öne doğru).
 */
export function er(C, { r0 = 0.42, dr = 0.095, n = 4, a0 = -0.95, a1 = 0.95, h = 0.2, w = 0.03, seed = 7 } = {}) {
  const rnd = rng(seed);
  const pts = [];
  for (let k = 0; k < n; k++) {
    const r = r0 + k * dr;
    const m = Math.max(6, Math.round((Math.abs(a1 - a0) * r) / 0.08));
    for (let i = 0; i <= m; i++) {
      const u = i / m;
      const a = k % 2 ? a1 + (a0 - a1) * u : a0 + (a1 - a0) * u;
      const rr = r + Math.sin(a * 6 + k * 1.7) * 0.013;
      pts.push(new THREE.Vector3(Math.cos(a) * rr, 0, Math.sin(a) * rr));
    }
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const sy = h / (2 * w);
  const parts = [];
  const tube = new THREE.TubeGeometry(curve, pts.length * 2, w, 10, false);
  tube.scale(1, sy, 1);
  parts.push(prep(tube, C.body));
  for (const end of [pts[0], pts[pts.length - 1]]) {
    parts.push(prep(place(new THREE.SphereGeometry(w, 12, 10), { p: [end.x, 0, end.z], s: [1, sy, 1] }), C.body));
  }
  // şeritlerin üzerindeki ribozomlar (granüllü endoplazmik retikulum)
  const count = Math.round(curve.getLength() / 0.085);
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();
  for (let i = 1; i < count; i++) {
    const u = i / count;
    curve.getPointAt(u, p);
    curve.getTangentAt(u, t);
    const side = i % 2 ? 1 : -1;
    const y = (rnd() - 0.5) * h * 0.55;
    const k = Math.sqrt(Math.max(0, 1 - (y / (h / 2)) ** 2)); // elips kesitin o yükseklikteki yarı genişliği
    parts.push(prep(place(new THREE.SphereGeometry(0.014, 7, 5), { p: [p.x - t.z * side * w * k, y, p.z + t.x * side * w * k] }), C.bead));
  }
  const g = join(parts);
  g.translate(0, h / 2, 0);
  return g;
}

/** Golgi aygıtı: yan yana dizili, hafifçe kıvrık yassı keseler ve yanında birkaç kesecik. */
export function golgi(C) {
  const parts = [];
  for (let k = 0; k < 5; k++) {
    const r = 0.3 + k * 0.078;
    const half = 0.62 - k * 0.045;
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const a = -half + (2 * half * i) / 14;
      pts.push(new THREE.Vector3(Math.sin(a) * r, 0, 0.45 - Math.cos(a) * r));
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 26, 0.03, 10, false);
    tube.scale(1, 2.1, 1);
    parts.push(prep(tube, C.body));
    for (const end of [pts[0], pts[pts.length - 1]]) {
      parts.push(prep(place(new THREE.SphereGeometry(0.041, 12, 10), { p: [end.x, 0, end.z], s: [1, 1.75, 1] }), C.body));
    }
  }
  for (const [x, z, r] of [
    [0.33, 0.16, 0.046],
    [-0.34, 0.06, 0.04],
    [0.14, 0.4, 0.05],
  ]) {
    parts.push(prep(place(new THREE.SphereGeometry(r, 14, 10), { p: [x, -0.015, z] }), C.vesicle));
  }
  const g = join(parts);
  g.translate(0, 0.063, 0);
  return g;
}

/** Mitokondri. open: üst yarısı kesik, içindeki kıvrımlar (krista) görünür. */
export function mitochondrion(C, open = false) {
  const R = 0.135;
  const L = 0.15;
  const k = 0.85;
  if (!open) {
    const g = new THREE.CapsuleGeometry(R, L * 2, 8, 20);
    g.rotateZ(PI / 2);
    g.scale(1, 0.86, 1);
    return bend(prep(g, C.shell), k);
  }
  const th = 0.034;
  const parts = [prep(capsuleBowl(R, L, th, 26), C.shell)];
  const floor = new THREE.ShapeGeometry(stadiumShape(R - th, L), 14);
  floor.rotateX(-PI / 2);
  floor.rotateY(PI / 2);
  floor.translate(0, -0.03, 0);
  parts.push(prep(floor, C.inside));
  const amp = (R - th) * 0.62;
  const pts = [];
  const m = 9;
  for (let i = 0; i <= m; i++) pts.push(new THREE.Vector3(-L - 0.03 + ((2 * L + 0.06) * i) / m, 0, i % 2 ? amp : -amp));
  const crista = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), 60, 0.02, 8, false);
  crista.scale(1, 1.5, 1);
  crista.translate(0, -0.012, 0);
  parts.push(prep(crista, C.crista));
  return bend(join(parts), k);
}

/** Kloroplast. open: üstü kesik, içinde üst üste dizili diskler (grana) görünür. */
export function chloroplast(C, open = false) {
  const S = [0.2, 0.105, 0.128];
  if (!open) return prep(place(new THREE.SphereGeometry(1, 28, 18), { s: S }), C.shell);
  const parts = [prep(place(ellipsoidBowl(1, 1, 0.17, 40), { s: S }), C.shell)];
  const floor = new THREE.CircleGeometry(0.84, 32);
  floor.rotateX(-PI / 2);
  parts.push(prep(place(floor, { s: [S[0], 1, S[2]], p: [0, -0.04, 0] }), C.inside));
  const stacks = [
    [-0.108, 0.004],
    [-0.04, 0.046],
    [-0.03, -0.042],
    [0.044, 0.03],
    [0.05, -0.046],
    [0.114, -0.006],
  ];
  for (const [x, z] of stacks) {
    for (let j = 0; j < 4; j++) {
      parts.push(prep(place(new THREE.CylinderGeometry(0.03, 0.03, 0.013, 14), { p: [x, -0.031 + j * 0.017, z] }), C.grana));
    }
  }
  // disk yığınlarını birbirine bağlayan lameller
  for (let i = 0; i < stacks.length - 1; i++) {
    const [x0, z0] = stacks[i];
    const [x1, z1] = stacks[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const box = new THREE.BoxGeometry(len, 0.006, 0.016);
    parts.push(prep(place(box, { r: [0, -Math.atan2(z1 - z0, x1 - x0), 0], p: [(x0 + x1) / 2, -0.012, (z0 + z1) / 2] }), C.grana));
  }
  return join(parts);
}

/** Sentrozom: birbirine dik duran iki sentriyol; her biri dokuz çubuktan oluşan kısa bir silindir. */
export function centrosome(C) {
  const barrel = (xf) => {
    const list = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 2 * PI;
      list.push(place(new THREE.CapsuleGeometry(0.02, 0.12, 4, 8), { p: [Math.cos(a) * 0.052, 0, Math.sin(a) * 0.052] }));
    }
    list.push(new THREE.CylinderGeometry(0.047, 0.047, 0.145, 16));
    return list.map((g, i) => prep(place(g, xf), i === 9 ? C.hole : C.body));
  };
  return join([...barrel({ p: [-0.07, 0.085, 0] }), ...barrel({ r: [0, 0.35, PI / 2], p: [0.075, 0.07, 0.03] })]);
}

/** Küçük küreler: lizozom, küçük koful. items: [x, y, z, r]. */
export function beads(items, hex, seg = 16) {
  return join(items.map(([x, y, z, r]) => prep(place(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), { p: [x, y, z] }), hex)));
}

/** Bitki hücresinin büyük merkezî kofulu: iki loblu, cam gibi parlak bir kese. */
export function centralVacuole(C) {
  return join([
    prep(place(new THREE.SphereGeometry(1, 40, 26), { s: [0.56, 0.3, 0.4] }), C.body),
    prep(place(new THREE.SphereGeometry(1, 32, 22), { s: [0.36, 0.25, 0.29], p: [0.4, -0.01, 0.14] }), C.body),
  ]);
}

/** Nükleoit: sitoplazmada serbest duran, halkasal DNA yumağı. */
export function nucleoid(C, { X = 0.6, Z = 0.19, r = 0.03 } = {}) {
  const pts = [];
  const n = 240;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 2 * PI;
    pts.push(new THREE.Vector3(X * Math.sin(2 * t) + 0.13 * Math.sin(7 * t + 0.4), 0.042 * Math.sin(5 * t) + 0.02 * Math.cos(11 * t), Z * Math.sin(3 * t + 0.6) + 0.055 * Math.cos(9 * t)));
  }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 420, r, 7, true);
  return prep(g, C.body);
}

/** Plazmitler: küçük DNA halkaları. items: [x, y, z, eğim]. */
export function plasmids(C, items) {
  return join(
    items.map(([x, y, z, tilt]) => {
      const g = new THREE.TorusGeometry(0.082, 0.021, 10, 30);
      g.rotateX(PI / 2 + tilt);
      return prep(place(g, { p: [x, y, z] }), C.body);
    }),
  );
}

/** Kamçılar: hücrenin bir ucundan çıkıp kaideye uzanan dalgalı iplikler. paths: [[x, y, z], ...] listeleri. */
export function flagella(C, paths, r = 0.021) {
  const parts = [];
  for (const path of paths) {
    const pts = path.map((p) => new THREE.Vector3(...p));
    parts.push(prep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 90, r, 7, false), C.body));
    const end = pts[pts.length - 1];
    parts.push(prep(place(new THREE.SphereGeometry(r, 8, 6), { p: [end.x, end.y, end.z] }), C.body));
  }
  return join(parts);
}

/**
 * Piluslar: hücre yüzeyinden çıkan kısa kıllar. Çubuk biçimli hücrenin (R, L) yüzeyine dağıtılır.
 * İki geometri döner: alt yarıdakiler (kâsede) ve üst yarıdakiler (kapakta).
 */
export function pili(C, R, L, { count = 190, len = 0.2, seed = 11 } = {}) {
  const rnd = rng(seed);
  const lower = [];
  const upper = [];
  const yAxis = new THREE.Vector3(0, 1, 0);
  const nrm = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const capShare = (2 * R) / (2 * R + 2 * L); // uçların yüzey payı
  for (let i = 0; i < count; i++) {
    let cx = 0;
    if (rnd() < capShare) {
      // yarım küre uç
      const u = rnd() * 2 - 1;
      const a = rnd() * 2 * PI;
      const s = Math.sqrt(1 - u * u);
      nrm.set(Math.abs(u), s * Math.cos(a), s * Math.sin(a));
      const right = rnd() < 0.5;
      if (!right) nrm.x = -nrm.x;
      cx = right ? L : -L;
    } else {
      const a = rnd() * 2 * PI;
      nrm.set(0, Math.cos(a), Math.sin(a));
      cx = (rnd() * 2 - 1) * L;
    }
    if (Math.abs(nrm.y) < 0.09) continue; // kesit kenarına denk gelenler atlanır
    const l = len * (0.7 + rnd() * 0.6);
    const g = new THREE.ConeGeometry(0.0085, l, 5, 1);
    g.translate(0, l / 2, 0);
    q.setFromUnitVectors(yAxis, nrm);
    g.applyQuaternion(q);
    g.translate(cx + nrm.x * R, nrm.y * R, nrm.z * R);
    (nrm.y < 0 ? lower : upper).push(prep(g, C.body));
  }
  return { lower: join(lower), upper: join(upper) };
}

/** Sitoplazmaya dağılmış ribozomlar. items: [x, y, z]. */
export function ribosomes(C, items, r = 0.02) {
  return join(items.map(([x, y, z]) => prep(place(new THREE.SphereGeometry(r, 8, 6), { p: [x, y, z] }), C.body)));
}
