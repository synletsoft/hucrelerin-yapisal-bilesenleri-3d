// Astra hücre atlası paketinden (three/scripts/scene/eukaryote.js) uyarlandı.
// Değişiklik: kapak geçişleri ve katman seçimi bu dosyadan çıkarıldı; gövde parçaları ve
// kapaklar ayrı döndürülür, kapakları oyunun katman sistemi (cell.js) yönetir.
// Hayvan ve bitki kesitlerinde aynı koordinatlar kullanılır.
import * as T from '../../vendor/three.bundle.min.js';
import { createOrganelles } from './organelles.js';
import { TONES } from './eukaryote-colors.js';

const TAU = Math.PI * 2;
const PLANE = .64;
const BASE = -.21;
const SIZE = 3.4;
const { cos, sin, abs, sqrt } = Math;
const point = (x, y, z) => new T.Vector3(x, y, z);

// Dış çevredeki küçük dalgalar tüm kesitlerde aynı yerde kalır.
function animalShape(a) {
  const r = 1.553 * (1 + .024 * sin(3 * a + .8) + .019 * sin(6 * a - 1) + .013 * sin(10 * a + 1));
  return { r, wave: .026 * cos(5 * a + .75) + .016 * sin(8 * a), corner: 0 };
}

function plantShape(a) {
  const angle = Math.PI / 3;
  const d = abs(a - Math.round(a / angle) * angle);
  // Altıgenin köşesindeki yuvarlatma iç zardan geçer. Çeperin
  // birleşme çıkıntıları ise yalnızca dış yüzünde bulunur.
  const r = 1.386 / cos(angle / 2 - sqrt(d * d + .0025));
  return { r, wave: .003 * sin(6 * a), corner: .10 / (1 + (d / .052) ** 4) };
}

// Profil satırı [bağıl yarıçap, yükseklik, renk, köşe çıkıntısı].
// Aynı çevre örnekleri kapalı gövde, kesit dudağı ve üst kapağı birleştirir.
function surface(shape, count, rows, upright = false) {
  const pos = [], colors = [], uv = [], index = [];
  const circle = Array.from({ length: count }, (_, i) => {
    const a = TAU * i / count;
    return { ...shape(a), c: cos(a), s: sin(a) };
  });
  let previous = null;
  for (const [fraction, height, hex, shoulder = 0] of rows) {
    const color = new T.Color(hex);
    const row = [];
    const n = fraction ? count : 1;
    for (let i = 0; i < n; i++) {
      const { c, s, r, wave, corner } = circle[i];
      const radius = r * fraction + corner * shoulder;
      const x = c * radius, z = s * radius;
      const y = height + wave * fraction ** 3 * Math.min(1, (height - BASE) * 1.5);
      row.push(pos.length / 3);
      pos.push(x, y, z);
      colors.push(color.r, color.g, color.b);
      if (upright) uv.push((x + .22 * z) / SIZE + .5, .24 + y * .48 + z * .073);
      else uv.push(x / SIZE + .5, z / SIZE + .5);
    }
    if (previous) {
      for (let i = 0; i < count; i++) {
        const j = (i + 1) % count;
        const a = previous[i] ?? previous[0], b = previous[j] ?? previous[0];
        const c = row[i] ?? row[0], d = row[j] ?? row[0];
        if (a !== b) index.push(a, c, b);
        if (c !== d) index.push(b, c, d);
      }
    }
    previous = row;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// Sabit yerleşimlerin temas gölgeleri tek bir sitoplazma dokusuna
// işlenir. Yüzeydeki ince kırılmalarla birlikte tek çizim çağrısı yeter.
function liquidMap(drops, cheap, shell = false) {
  const size = cheap ? 128 : 256;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) * TAU / size;
    const y = Math.floor(i / size) * TAU / size;
    const a = 13 * x + 6 * y + sin(8 * y) + sin(7 * x + 5 * y);
    const b = 9 * y - 8 * x + cos(7 * y + 4 * x) + sin(5 * x);
    const w = .5 * cos(a) + .5 * sin(b);
    const caustic = 1 / (1 + 65 * w * w);
    const light = shell
      ? 216 + 26 * caustic + 9 * sin(4 * x) * cos(5 * y)
      : 200 + 43 * caustic + 11 * sin(4 * x) * cos(5 * y);
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = light;
    data[i * 4 + 3] = 255;
  }
  const scale = size / SIZE;
  for (const { x, z, rx, rz, a, strength } of drops) {
    const cx = (x - .015) * scale + size / 2, cy = (z - .019) * scale + size / 2;
    const range = Math.ceil(Math.max(rx, rz) * 1.95 * scale);
    const c = cos(a), s = sin(a);
    for (let v = Math.max(0, Math.floor(cy) - range); v < Math.min(size, cy + range); v++) {
      for (let u = Math.max(0, Math.floor(cx) - range); u < Math.min(size, cx + range); u++) {
        const dx = (u - cx) / scale, dz = (v - cy) / scale;
        const d = ((dx * c - dz * s) / rx) ** 2 + ((dx * s + dz * c) / rz) ** 2;
        const t = Math.min(1, Math.max(0, (3.10 - d) / 2.4));
        const shade = 1 - strength * t * t * (3 - 2 * t);
        const i = 4 * (u + size * v);
        data[i] *= shade;
        data[i + 1] *= shade;
        data[i + 2] *= shade;
      }
    }
  }
  const map = new T.DataTexture(data, size, size);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export const PLANE_Y = PLANE;
export const BASE_Y = BASE;

export function makeEukaryote({ cheap, cell }) {
  const plant = cell === 'plant';
  const root = new T.Group();
  root.name = cell;
  const parts = {}, items = {}, covers = {}, anchors = {}, caps = [], drops = [];
  const org = createOrganelles({ cheap });
  const shape = plant ? plantShape : animalShape;
  const N = plant ? (cheap ? 144 : 240) : (cheap ? 84 : 156);
  const gel = plant ? TONES.plantGel : TONES.animalGel;
  const grain = liquidMap([], cheap, true);

  function attach(id, object, top = true) {
    root.add(object);
    object.name = id;
    if (top) (items[id] ??= []).push(object);
    parts[id] ??= [];
    object.traverse((mesh) => {
      if (mesh.isMesh) parts[id].push(mesh);
    });
    return object;
  }
  function ceramic(roughness, coat, extra = {}) {
    const settings = { vertexColors: true, roughness, ...extra };
    return cheap
      ? new T.MeshStandardMaterial(settings)
      : new T.MeshPhysicalMaterial({ ...settings, clearcoat: coat, clearcoatRoughness: .23 });
  }
  function shell(id, rows, roughness = .35) {
    const material = ceramic(roughness, .44, { map: grain });
    if (!cheap) {
      material.bumpMap = grain;
      material.bumpScale = .012;
    }
    return attach(id, new T.Mesh(surface(shape, N, rows, true), material));
  }
  function cover(id, rows, height, opacity = 1) {
    const material = ceramic(opacity < 1 ? .15 : .3, .45, { transparent: true, depthWrite: false, map: grain });
    const mesh = attach(id, new T.Mesh(surface(shape, N, rows, id === 'wall'), material), false);
    mesh.renderOrder = 10 - caps.length;
    mesh.userData.baseOpacity = opacity;
    covers[id] = mesh;
    caps.push({ id, mesh, height, opacity, amount: 0 });
  }

  if (!plant) {
    const { deep, base, glint, lip, inside } = TONES.animal;
    const bowl = [];
    const steps = cheap ? 12 : 22;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      bowl.push([sin(t * Math.PI / 2) ** .56, .713 - .923 * cos(t * Math.PI / 2) ** .72,
        new T.Color(deep).lerp(new T.Color(base), t ** 1.6)]);
    }
    shell('membrane', [...bowl,
      [.997, .733, lip], [.988, .747, glint], [.975, .751, lip],
      [.962, .743, lip], [.954, .725, base], [.95, .64, inside], [.93, .565, deep],
    ], .31);
    const dome = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      dome.push([i === steps ? 0 : cos(t * Math.PI / 2), .709 + .931 * sin(t * Math.PI / 2),
        new T.Color(base).lerp(new T.Color(lip), t * .66)]);
    }
    cover('membrane', dome, 1.64);
    anchors.membrane = point(.27, .692, 1.46);
  } else {
    const w = TONES.wall;
    shell('wall', [
      [0, BASE, w.deep], [.89, BASE, w.deep, .83], [.954, -.20, w.deep, .94],
      [.978, -.174, w.deep, .98], [.99, -.133, w.deep, 1], [.992, -.087, w.inside, 1],
      [.999, .48, w.base, 1], [1, .696, w.lip, 1], [.996, .74, w.lip, 1], [.985, .765, w.glint, .99],
      [.967, .775, w.lip, .91], [.939, .775, w.lip, .12], [.919, .767, w.glint],
      [.91, .747, w.base], [.906, .697, w.inside], [.894, .565, w.deep],
    ]);
    cover('wall', [
      [.996, .729, w.lip, .98], [1, .786, w.lip, 1], [.992, 1.194, w.base, .96],
      [.987, 1.232, w.lip, .94], [.976, 1.26, w.glint, .91],
      [.96, 1.277, w.lip, .82], [.937, 1.287, w.lip, .13],
      [.8, 1.31, w.base], [.44, 1.33, w.lip], [0, 1.35, w.lip],
    ], 1.35);
    const m = TONES.membrane;
    shell('membrane', [
      [.91, .61, m.deep], [.91, .712, m.base], [.903, .737, m.lip],
      [.89, .741, m.glint], [.878, .734, m.lip], [.87, .712, m.base],
      [.866, .636, m.inside], [.853, .57, m.deep],
    ], .28);
    cover('membrane', [
      [.908, .707, m.base], [.905, 1.06, m.base], [.897, 1.12, m.lip],
      [.875, 1.163, m.glint], [.847, 1.184, m.lip], [.77, 1.202, m.base],
      [.41, 1.235, m.lip], [0, 1.25, m.lip],
    ], 1.25);
    anchors.wall = point(.58, .63, 1.38);
    anchors.membrane = point(-.47, .73, 1.23);
  }

  function place(id, item, x, z, angle, scale, width, depth, height) {
    item.position.set(x, PLANE, z);
    item.rotation.y = angle;
    item.scale.setScalar(scale);
    attach(id, item);
    anchors[id] ??= point(x, PLANE + height * scale, z);
    drops.push({ x, z, rx: width * scale * .53, rz: depth * scale * .53, a: angle, strength: .63 });
  }

  if (!plant) {
    place('nucleus', org.nucleus(), -.26, -.31, 0, 1.095, 1, 1, .54);
    place('er', org.er(), -.26, -.31, .05, 1.095, 1.72, 1.57, .31);
    anchors.er.set(-.41, .942, .51);
    place('mito', org.mito(), -.63, .928, -.40, 1.05, .81, .42, .29);
    place('mito', org.mito(), .825, -.602, -.71, .97, .81, .42, .29);
    place('golgi', org.golgi(), .839, .628, .72, 1.07, .76, .5, .31);
    anchors.cytoplasm = point(1.143, PLANE, .006);
  } else {
    place('nucleus', org.nucleus(), -.72, -.345, 0, .704, 1, 1, .52);
    place('er', org.er(true), -.265, -1.375, .038, .81, .94, .6, .29);
    anchors.er.set(-.245, .846, -.917);
    Object.assign(drops.at(-1), { x: -.255, z: -.91, a: 0 });
    place('golgi', org.golgi(), -.949, .318, -1.26, .765, .76, .50, .31);
    place('mito', org.mito(), .983, .064, 1.14, .92, .81, .42, .29);
    place('chloroplast', org.chloroplast(), .578, .831, .627, .97, .83, .44, .28);
    const rear = org.chloroplast();
    place('chloroplast', rear, .551, -.829, -.486, .956, .83, .44, .28);
    rear.rotateX(.195);

    const v = TONES.vacuole;
    const oval = (a) => ({ r: 1 + .067 * sin(3 * a + .42) + .024 * cos(4 * a), corner: 0, wave: 0 });
    const cushion = surface(oval, cheap ? 48 : 88, [
      [0, -.03, v.deep], [.895, -.013, v.deep], [.952, .007, v.base],
      [.987, .033, v.lip], [1, .086, v.glint], [.996, .113, v.lip],
      [.979, .145, v.base], [.95, .177, v.base], [.88, .227, v.base],
      [.789, .27, v.base], [.663, .308, v.top], [.505, .336, v.top],
      [.33, .353, v.top], [.19, .361, v.top], [0, .365, v.top],
    ]);
    const points = cushion.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i);
      points.setZ(i, points.getZ(i) * (1 - .155 * cos(5 * x)) + .048 * x * x);
    }
    cushion.scale(.922, 1, .467);
    cushion.computeVertexNormals();
    const vacuole = new T.Mesh(cushion, ceramic(.19, .78, { map: grain }));
    place('vacuole', vacuole, -.048, .218, .93, 1, 1.88, .97, .35);
    anchors.cytoplasm = point(.126, PLANE, -.89);
  }

  // Serbest ribozomlar organeller arasındaki boşluklara dağılır. Örnekleme
  // sabittir, görünüm ya da cihaz değiştiğinde hedef aynı noktada kalır.
  const grains = [plant ? [.045, 1.018, .031] : [.101, 1.13, .034]];
  const seedCount = plant ? 48 : 65;
  let seed = plant ? 440 : 201;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < 3000 && grains.length < seedCount; i++) {
    const a = TAU * random();
    const r = sqrt(random()) * (shape(a).r * (plant ? .86 : .941) - .06);
    const x = cos(a) * r, z = sin(a) * r;
    if ((x - anchors.cytoplasm.x) ** 2 + (z - anchors.cytoplasm.z) ** 2 < .01) continue;
    if (drops.some((d) => {
      const u = x - d.x, v = z - d.z;
      return ((u * cos(d.a) - v * sin(d.a)) / (d.rx + .062)) ** 2
        + ((u * sin(d.a) + v * cos(d.a)) / (d.rz + .062)) ** 2 < 1;
    })) continue;
    if (grains.some(([u, v]) => (x - u) ** 2 + (z - v) ** 2 < .01)) continue;
    grains.push([x, z, .016 + .013 * random()]);
  }
  const spheres = new T.InstancedMesh(
    new T.SphereGeometry(1, cheap ? 8 : 12, cheap ? 5 : 8),
    new T.MeshStandardMaterial({ color: TONES.ribosome, roughness: .33 }), grains.length,
  );
  const matrix = new T.Matrix4();
  grains.forEach(([x, z, r], i) => {
    spheres.setMatrixAt(i, matrix.makeScale(r, r * .96, r).setPosition(x, PLANE + r * .64, z));
    drops.push({ x, z, rx: r * 1.45, rz: r * 1.45, a: 0, strength: .45 });
  });
  attach('ribosome', spheres);
  anchors.ribosome = point(grains[0][0], PLANE + .041, grains[0][1]);

  const radius = plant ? .869 : .953;
  const map = liquidMap(drops, cheap);
  const pool = surface(shape, N, [
    [radius, .61, gel.rim], [radius, .663, gel.edge], [radius - .012, .649, gel.rim],
    [radius - .044, PLANE, gel.rim], [radius - .15, PLANE, gel.base],
    [.55, PLANE, gel.base], [.25, PLANE, gel.base], [0, PLANE, gel.base],
  ]);
  const gloss = ceramic(.29, .42, { map });
  if (!cheap) {
    gloss.bumpMap = map;
    gloss.bumpScale = .016;
  }
  attach('cytoplasm', new T.Mesh(pool, gloss));
  const lid = [];
  const height = plant ? .59 : .912;
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    lid.push([i === 16 ? 0 : radius * cos(t * Math.PI / 2) ** (plant ? .55 : 1),
      PLANE + height * sin(t * Math.PI / 2), i < 2 ? gel.edge : gel.lid]);
  }
  cover('cytoplasm', lid, PLANE + height, .36);

  return { root, items, covers, anchors, plane: PLANE, base: BASE, shape };
}
