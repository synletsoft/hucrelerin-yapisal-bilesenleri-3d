import * as T from '../../vendor/three.bundle.min.js';
import { ORGANELLES as C } from './organelle-colors.js';

const { sin, cos, PI, sqrt, abs, pow } = Math;
const TAU = 2 * PI;
const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, i * TAU / n));
const signedPow = (v, p) => Math.sign(v) * pow(abs(v), p);
const hues = new Map();

// Biçim ve benekler her açılışta aynı yerde kalır.
function random(seed) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
}

// Bir organelin tüm kıvrımlarını ve taneciklerini aynı tamponda topla.
// Farklı organeller, seçildiklerinde birbirini etkilemeyen malzemeler alır.
function surface(name) {
  const xyz = [], rgb = [], ids = [], normals = [];
  function point(x, y, z, hue, light = 1, normal = null) {
    if (!hues.has(hue)) hues.set(hue, new T.Color(hue));
    const c = hues.get(hue);
    const i = xyz.length / 3;
    xyz.push(x, y, z);
    rgb.push(c.r * light, c.g * light, c.b * light);
    if (normal) normals.push(i, ...normal);
    return i;
  }
  function band(a, b, reverse = false, closed = true) {
    if (reverse) [a, b] = [b, a];
    const count = closed ? a.length : a.length - 1;
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % a.length;
      ids.push(a[i], a[j], b[i], a[j], b[j], b[i]);
    }
  }
  function cap(row, center, reverse = false, closed = true) {
    const count = closed ? row.length : row.length - 1;
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % row.length;
      if (reverse) ids.push(row[j], row[i], center);
      else ids.push(row[i], row[j], center);
    }
  }
  function ball(x, y, z, r, hue, n, grain = 0) {
    const m = Math.max(4, Math.round(n * .55));
    const noise = grain && random(561);
    let prev;
    for (let j = 1; j < m; j++) {
      const b = PI * (j / m - .5);
      const row = ring(n, (_, a) => {
        const u = sin(a) * cos(b), v = sin(b), w = cos(a) * cos(b);
        const ripple = grain && grain * (noise()*2 - 1 + .28*sin(24*u + 13*v - 7*w));
        const d = r * (1 + .017 * ripple);
        return point(x + d*u, y + d*v, z + d*w, hue, .69 + .31*v + ripple * .25);
      });
      if (prev) band(prev, row);
      else cap(row, point(x, y - r, z, hue, .67), true);
      prev = row;
    }
    cap(prev, point(x, y + r, z, hue));
  }
  function finish(roughness = .33) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    geo.setIndex(ids);
    geo.computeVertexNormals();
    // Komşu gözenek yamalarının ortak kenarları tam küresel normal kullanır.
    const attr = geo.getAttribute('normal');
    for (let i = 0; i < normals.length; i += 4) {
      attr.setXYZ(normals[i], normals[i + 1], normals[i + 2], normals[i + 3]);
    }
    const material = new T.MeshStandardMaterial({
      vertexColors: true, roughness, metalness: .04, envMapIntensity: .77,
    });
    const group = new T.Group();
    const mesh = new T.Mesh(geo, material);
    group.name = mesh.name = name;
    group.add(mesh);
    return group;
  }
  return { point, band, cap, ball, finish };
}

function makeNucleus(cheap) {
  const g = surface('nucleus');
  const c = C.nucleus, rand = random(1907);
  const h = .24, r = .5, low = -Math.asin(h / r);
  const left = -.32, right = 1.82, end = left + TAU;
  const sub = cheap ? 3 : 5;
  function shell(a, b, radius = r, hue = c.shell, shade = 1, smooth = true) {
    const x = sin(a) * cos(b), y = sin(b), z = cos(a) * cos(b);
    const light = .43 + .57 * Math.min(1, 2 * (h + r*y));
    return g.point(radius*x, h + radius*y, radius*z, hue, shade * light, smooth ? [x,y,z] : null);
  }

  // Her küre yamasının çevresi bir paralel ve meridyen ızgarasına oturur.
  // Ortadaki yuvarlak deliğe doğru dudak, kanal duvarı ve gölgeli dip oluşur.
  function pore(a0, a1, b0, b1, ratio) {
    const a = a0 + (a1 - a0) * (.38 + rand() * .24);
    const b = b0 + (b1 - b0) * (.4 + rand() * .2);
    const radius = .018 + rand() * .008;
    const border = [], dirs = [];
    function edge(u, v) {
      const az = a0 + u * (a1 - a0), el = b0 + v * (b1 - b0);
      border.push(shell(az, el));
      const t = Math.atan2(el - b, (az - a) * cos(b));
      dirs.push([cos(t) / cos(b), sin(t)]);
    }
    const n = sub * ratio;
    for (let j = 0; j < n; j++) edge(j / n, 0);
    for (let j = 0; j < sub; j++) edge(1, j / sub);
    for (let j = 0; j < n; j++) edge(1 - j / n, 1);
    for (let j = 0; j < sub; j++) edge(0, 1 - j / sub);
    let prev = border;
    function throat(scale, depth, color, smooth) {
      const row = dirs.map(([u, v]) => shell(a + u*radius*scale/r, b + v*radius*scale/r, r-depth, color, 1, smooth));
      g.band(prev, row);
      prev = row;
    }
    throat(1.18, 0, c.shell, true);
    if (!cheap) throat(1, .002, c.lip, false);
    throat(.85, .006, c.pore, false);
    throat(.72, .023, c.deep, false);
    g.cap(prev, shell(a, b, r - .026, c.deep, .55, false));
  }
  const lats = [low, low / 2, 0, .295, .59, .885, 1.18, 1.40];
  for (let j = 0; j < lats.length - 1; j++) {
    const size = j === 6 ? 3 : j === 5 ? 2 : 1;
    const strip = (a, b, cols) => {
      const step = (b - a) / cols;
      for (let i = 0; i < cols; i += size) {
        pore(a + i*step, a + (i + size)*step, lats[j], lats[j+1], size);
      }
    };
    strip(right, end, 12);
    if (j < 2) strip(left, right, 6);
  }
  const arc = (n, fn) => Array.from({ length: n+1 }, (_, i) => fn(i / n));
  const crown = arc(12*sub, (u) => shell(right + (end-right)*u, 1.40));
  g.cap(crown, shell(0, PI/2), false, false);
  const base = [
    ...arc(12*sub, (u) => shell(right + (end-right)*u, low)).slice(0, -1),
    ...arc(6*sub, (u) => shell(left + (right-left)*u, low)).slice(0, -1),
  ];
  g.cap(base, g.point(0,0,0,c.shell), true);

  // Eksik küre diliminin tabanı ve iki duvarı. Işıklı ince kenar
  // çift katlı çekirdek zarını, mat kesit çekirdeğin içini gösterir.
  function cut(map, reverse, segments) {
    const levels = [0, .10, .16, .21, .29, .39, .457, .472, .476, .492, r];
    let prev;
    for (const d of levels.slice(1)) {
      const row = arc(segments, (u) => {
        const [x,y,z] = map(u, d);
        const near = T.MathUtils.clamp((Math.hypot(x - .075,y - .033,z - .095) - .17) / .23, 0, 1);
        const seam = Math.min(1, u*8, (1-u)*8);
        const ao = .12 + .67*near + .21*seam + (rand()-.5)*.09;
        const color = d < .476 ? c.inside : d < .492 ? c.edge : c.lip;
        return g.point(x, h + y, z, color, ao);
      });
      if (prev) g.band(prev, row, reverse, false);
      else g.cap(row, g.point(0,h,0,c.inside,.42), !reverse, false);
      prev = row;
    }
  }
  cut((t,d) => [d*sin(left+t*(right-left)), 0, d*cos(left+t*(right-left))], true, 6*sub);
  // Kesitin dış kenarını gözenekli kabuğun düğümleriyle bire bir eşle.
  const edgeAngles = [];
  for (let j = 2; j < lats.length - 1; j++) {
    for (let i = 0; i < sub; i++) edgeAngles.push(lats[j] + (lats[j+1]-lats[j])*i/sub);
  }
  edgeAngles.push(lats.at(-1), PI/2);
  for (const a of [left, right]) {
    cut((t,d) => {
      const b = edgeAngles[Math.round(t*(edgeAngles.length-1))];
      return [d*sin(a)*cos(b), d*sin(b), d*cos(a)*cos(b)];
    }, a === right, edgeAngles.length-1);
  }
  g.ball(.075, h+.033, .095, .184, c.nucleolus, cheap ? 28 : 72, cheap ? .4 : 1);
  return g.finish(.33);
}

// Bir orta eğri boyunca düşey, iki yüzü ve üst dudağı yuvarlatılmış bir
// zar süpürür. Kesit boyunca koyulaşan renk, bitişik kıvrımları ayırır.
function ribbon(g, path, n, colors, cheap, tilt = 0, pocket = false) {
  const steps = [
    [.65, 0, colors.foot], [1, .10, colors.foot], [1, .4, colors.side],
    [1, .89, colors.top], [.83, .974, colors.top], [0, 1, colors.rim],
    [-.83, .974, colors.top], [-1, .89, colors.top], [-1, .40, colors.side],
    [-1, .10, colors.foot], [-.65, 0, colors.foot],
  ].filter((_, i) => !cheap || (i !== 4 && i !== 6 && i !== 1 && i !== 9));
  if (pocket) {
    steps.splice((steps.length-1)/2, 1,
      [.63,1,colors.rim], [.36,.97,colors.top], [0,.92,colors.foot],
      [-.36,.97,colors.top], [-.63,1,colors.rim]);
  }
  let prev;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const { x, z, y, top, width } = path(t);
    const a = path(t - .0001), b = path(t + .0001);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const nx = (a.z - b.z) / len, nz = (b.x - a.x) / len;
    const taper = Math.min(1, Math.min(i, n-i) * .5);
    const row = steps.map(([side,v,hue]) => {
      const d = width * side * (.24 + .76*sqrt(taper)) + tilt * v*v;
      return g.point(x + nx*d, y + (top-y)*v, z + nz*d, hue, .42 + .58*v - (side < 0 ? .14 : 0));
    });
    if (prev) g.band(prev, row, true);
    if (!i || i === n) g.cap(row, g.point(x,(y+top)/2,z,colors.side), i === n);
    prev = row;
  }
}

function makeER(cheap, narrow) {
  const g = surface('er');
  const rand = random(424);
  const ranges = [
    [[-1.9, -.42], [-.39, 1.7]],
    [[-1.77, -1.04], [-.99, .51], [.56, 1.49]],
    [[-1.59, -.51], [-.46,.27], [.33,1.23]],
    [[-1.35,-.81], [-.74, .09], [.15, .90]],
  ];
  ranges.forEach((spans, row) => {
    const phase = row*2.8;
    const R = .562 + row * .092;
    for (const [from,to] of spans) {
      const start = from * (narrow ? .42 : 1) - .035;
      const arc = (to-from) * (narrow ? .42 : 1) + .07;
      const length = arc * R;
      const line = (t) => {
        const a = start + arc*t;
        const len = Math.min(.062, length * .27);
        const curl = Math.max(0, 1 - Math.min(t,1-t)*length/len);
        const angle = a + (t<.5 ? 1 : -1) * len*(curl - sin(curl*PI)/PI)/R;
        const b = a*13 + phase;
        const radius = R + .011*sin(b) + .004*sin(2*b+1) + (row === 3 ? -1 : 1)*len*(1-cos(curl*PI))/PI;
        const top = .301 - .031*row + .016*sin(7*a+phase) + .01*cos(15*a+phase) - .018*curl;
        return { x: radius*sin(angle), z: radius*cos(angle), width: .010 + .002*cos(b), y: 0, top };
      };
      ribbon(g, line, 8 + Math.ceil(length * (cheap ? 48 : 87)), C.er, cheap, .004);
      // Tanecikler retikulumun sitoplazmaya bakan yüzüne bağlı kalır.
      const count = Math.floor(length * 18);
      for (let j = 0; j < count; j++) {
        const pad = Math.min(.29,.065/length);
        const t = pad + (1 - 2*pad)*(j+rand())/count;
        const p = line(t), a = start + arc*t;
        const v = .22 + .72*rand();
        const d = p.width + .004 + .004*v*v;
        g.ball(p.x + d*sin(a), p.top*v, p.z + d*cos(a), .007 + .0045*rand(), C.er.bead, cheap ? 6 : 8);
      }
    }
  });
  return g.finish(.245);
}

function makeGolgi(cheap) {
  const g = surface('golgi');
  for (let i = 0; i < 4; i++) {
    const line = (t) => {
      const s = t*2 - 1, lobe = Math.exp(-Math.pow((abs(s)-.89)*8,2));
      const x = s * [.36,.338,.295,.255][i] + .01*sin(i*4);
      const z = -.19 + i*.080 + .077*(1-s*s) + .015*sin(5*s+i*.35) + .014*s*sin(i);
      const top = .289 - .021*i + .019*sin(4*s+i) + .03*lobe;
      return { x, z, width: .021 + .014*lobe, y: 0, top };
    };
    ribbon(g, line, cheap ? 26 : 48, C.golgi, cheap, .014, true);
  }
  for (const [x,y,z,r] of [
    [-.32,.075,.095,.053], [-.23,.098,.186,.05], [-.10,.05,.199,.046],
    [.057,.083,.206,.042], [.195,.104,.174,.052], [.313,.054,.094,.049],
  ]) g.ball(x, y, z, r, C.golgi.bead, cheap ? 10 : 18);
  return g.finish(.24);
}

// Mitokondri ve kloroplastın içi açık kesiti. Yuvarlatılmış çift kenar
// dış zarla organelin iç kısmını birbirinden ayırır.
function bowl(g, green, cheap) {
  const c = green ? C.chloroplast : C.mito;
  const size = green ? [.415, .220, .32, .93] : [.405, .210, .34, .76];
  const [rx,rz,h,p] = size;
  const rows = [
    [.48,0,c.foot], [.72,.045,c.foot], [.90,.17,c.foot], [.98,.4,c.side],
    [1,.63,c.side], [.99,.85,c.side], [.964,.95,c.top], [.934,.99,c.rim],
    [.90,1,c.rim], [.866,.979,c.top], [.846,.93,c.inside], [.845,.61,c.inside],
    [.81,.48,c.inside], [.76,.395,c.inside], [.64,.35,c.floor], [.28,.34,c.floor],
  ];
  let prev;
  for (const [scale, height, hue] of rows) {
    const row = ring(cheap ? 32 : 64, (_,a) => {
      const x = signedPow(sin(a),p)*scale;
      const z = signedPow(cos(a),p)*scale*rz + (x*x - .4)*.029;
      const slope = (green ? .105 : .07) * (1+cos(a));
      return g.point(rx*x, height*h*(1-slope*height), z, hue, .42 + .58*height);
    });
    if (prev) g.band(prev,row);
    else g.cap(row,g.point(0,0,0,c.foot),true);
    prev = row;
  }
  g.cap(prev,g.point(0,h*.34,0,c.floor));
}

function makeMito(cheap) {
  const g = surface('mito');
  bowl(g, false, cheap);
  // İç zarın kesintisiz kıvrımları kristaları oluşturur.
  const fold = (t) => {
    const a = 8*PI*t;
    const x = .627 * (t - .5 - .57*sin(2*a)/(16*PI)) + .039*pow(2*t-1,15);
    const z = .125*sin(a)*(1 - .46*pow(abs(2*t-1),4)) + .022*(x*x/.16 - .4);
    return { x, z, y: .104, top: .31 + .009*cos(3*a/4), width: .012 };
  };
  ribbon(g,fold,cheap ? 68 : 144,C.mito.fold,cheap);
  return g.finish(.225);
}

function makeChloroplast(cheap) {
  const g = surface('chloroplast');
  bowl(g, true, cheap);
  const c = C.chloroplast.granum;
  function disc(x,y,z,r) {
    let prev;
    for (const [s,h,col] of [[.85,0,c.foot],[.983,.21,c.side],[1,.60,c.side],[.96,.88,c.rim],[.84,1,c.top]]) {
      const row = ring(cheap ? 14 : 24, (_,a) => g.point(x + s*r*sin(a),y + .041*h,z + s*r*cos(a),col));
      if (prev) g.band(prev,row);
      else g.cap(row,g.point(x,y,z,c.foot),true);
      prev = row;
    }
    g.cap(prev,g.point(x,y+.041,z,c.top));
  }
  for (const [x,z,n,r] of [[-.202,.006,4,.085],[0,-.017,5,.094],[.201,.008,4,.085]]) {
    for (let i=0; i<n; i++) disc(x+.003*sin(i*2),.104+i*.043,z+.003*cos(i*2),r);
  }
  ribbon(g,t=>({x:(t-.5)*.404,z:0,y:.166,top:.180,width:.020}),8,c,cheap);
  return g.finish(.25);
}

export function createOrganelles({ cheap = false } = {}) {
  return {
    nucleus: () => makeNucleus(cheap),
    er: (narrow = false) => makeER(cheap, narrow),
    golgi: () => makeGolgi(cheap),
    mito: () => makeMito(cheap),
    chloroplast: () => makeChloroplast(cheap),
  };
}
