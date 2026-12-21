// Arka plan: bir gösteri stüdyosu. İki görünümü vardır (renkler palette.js içinde):
//  - koyu: laboratuvar stüdyosu. Kaidenin çevresindeki ışık havuzu zemine ışık ekler.
//  - açık: inci beyazı sonsuz fon. Derinliği gölgeler verir; ışık havuzu zemini hafifçe renklendirir,
//    fon bakış açısına göre sedef gibi çok hafif renk değiştirir.
// Zemin, mikroskop altındaki bir dokuyu andıran çokgen hücre ağıyla kaplıdır ve arka duvarla kesintisiz
// birleşir; maket, gösteri kaidesinin üzerinde durur. Işık hücre tamamlandıkça ısınır, kural çiğnenince kızarır.
import * as THREE from '../vendor/three.bundle.min.js';
import { PALETTES } from './palette.js';

export const FLOOR_Y = -0.58;
export const PODIUM_TOP = -0.4;
export const PODIUM_R = 2.05;

// Fon ve zeminin ortak kullandığı renk işlevleri (zemin, uzakta aynı işlevle fona karışır).
const BACKDROP_GLSL = /* glsl */ `
uniform vec3 cDeep; uniform vec3 cHaze; uniform vec3 cCool; uniform vec3 cWarm; uniform vec3 cAlert;
uniform float uEnergy; uniform float uAlert; uniform float uLight;
// zemindeki ışık havuzunun rengi: hücre kuruldukça serin mordan kehribara döner
vec3 glowColor() {
  vec3 g = mix(cCool, cWarm, smoothstep(0.15, 1.0, uEnergy) * 0.8);
  return mix(g, cAlert, uAlert * 0.5);
}
vec3 backdrop(vec3 d) {
  // ufukta hafif aydınlık, yukarı doğru koyulaşan düz bir fon
  vec3 col = mix(cHaze, cDeep, smoothstep(-0.04, 0.46, d.y));
  float g = pow(max(dot(d, normalize(vec3(0.0, 0.18, -1.0))), 0.0), 2.4);
  // koyu: maketin arkasında geniş, serin ve yumuşak bir ışık; kural ihlalinde hafifçe ısınır
  vec3 dk = col + mix(cCool, cAlert, uAlert * 0.18) * g * 0.06;
  // açık: arkadan aydınlanan beyaz fon ve sedef parıltısı (bakış açısıyla değişen çok hafif renk oyunu)
  vec3 lt = mix(col, vec3(1.0), g * 0.78);
  vec3 nacre = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.33, 0.67) + d.x * 0.42 + d.y * 0.95 + 0.08));
  lt += (nacre - 0.5) * 0.1 * (1.0 - g * 0.45);
  lt = mix(lt, cAlert, uAlert * 0.06);
  return mix(dk, lt, uLight);
}`;

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let softDot = null;
/** Ortası dolu, kenarı eriyen yuvarlak doku (parıltı, hale, temas gölgesi). */
export function softDotTexture() {
  if (!softDot) {
    softDot = canvasTexture(128, 128, (g) => {
      const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, 'rgba(255,255,255,1)');
      r.addColorStop(0.22, 'rgba(255,255,255,0.85)');
      r.addColorStop(0.5, 'rgba(255,255,255,0.28)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 128, 128);
    });
  }
  return softDot;
}

export function glowSprite(color, size, opacity = 1) {
  const m = new THREE.SpriteMaterial({ map: softDotTexture(), color, transparent: true, opacity, depthWrite: false, toneMapped: false });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
}

const FONT = '"Inter Variable", -apple-system, "Segoe UI", system-ui, sans-serif';

/** Kaidenin üst yüzü: ince halkalar ve çevresinde fikirlerin adları. Çentiklerin yerinde görev halkası durur (cell.js). */
function podiumTexture(C) {
  const S = 1024;
  return canvasTexture(S, S, (g) => {
    const c = S / 2;
    const base = g.createRadialGradient(c, c, 0, c, c, c);
    base.addColorStop(0, C.base[0]);
    base.addColorStop(0.62, C.base[1]);
    base.addColorStop(1, C.base[2]);
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    const ring = (r, w, col) => {
      g.beginPath();
      g.arc(c, c, r, 0, Math.PI * 2);
      g.lineWidth = w;
      g.strokeStyle = col;
      g.stroke();
    };
    ring(c - 12, 5, C.inlay); // kehribar kakma halka
    ring(c - 26, 2, C.ring);
    for (let i = 1; i <= 5; i++) ring(i * 76, 1.5, C.rings);
    // çevre yazısı
    const text = 'Katman düzeni   ·   Prokaryot–ökaryot ayrımı   ·   Yapı–görev ilişkisi   ·   ';
    const full = text.repeat(2);
    g.font = `600 25px ${FONT}`;
    g.fillStyle = C.text;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // harflerin tepesi dışa bakar: kaidenin karşı kenarındaki yazı, önden bakan kameraya düz görünür
    const R = c - 62;
    const step = (Math.PI * 2) / full.length;
    for (let i = 0; i < full.length; i++) {
      const ang = -Math.PI / 2 + i * step;
      g.save();
      g.translate(c + Math.cos(ang) * R, c + Math.sin(ang) * R);
      g.rotate(ang + Math.PI / 2);
      g.fillText(full[i], 0, 0);
      g.restore();
    }
  });
}

export function createEnvironment(ctx, themeName = 'dark') {
  const { scene } = ctx;
  const group = new THREE.Group();
  group.name = 'ortam';
  scene.add(group);

  const uniforms = {
    cDeep: { value: new THREE.Color() },
    cHaze: { value: new THREE.Color() },
    cCool: { value: new THREE.Color() },
    cWarm: { value: new THREE.Color() },
    cAlert: { value: new THREE.Color() },
    uEnergy: { value: 0 },
    uAlert: { value: 0 },
    uLight: { value: 0 },
  };

  // --- fon: kamerayı izleyen kubbe ---
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(140, 48, 24),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vDir = w.xyz - cameraPosition;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        ${BACKDROP_GLSL}
        void main() {
          vec3 col = backdrop(normalize(vDir));
          // renk bantlarını önleyen çok hafif gren
          col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  group.add(dome);

  // --- zemin: altıgen ağ, ışık havuzu, sığ açıda parlayan yüzey ---
  const floorUniforms = {
    ...uniforms,
    cFloor: { value: new THREE.Color() },
    cLine: { value: new THREE.Color() },
    cShade: { value: new THREE.Color() },
    uPodium: { value: new THREE.Vector3(0, PODIUM_R, 0) },
  };
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(140, 64),
    new THREE.ShaderMaterial({
      uniforms: floorUniforms,
      toneMapped: false,
      vertexShader: /* glsl */ `
        varying vec3 vWorld;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vWorld = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vWorld;
        uniform vec3 cFloor; uniform vec3 cLine; uniform vec3 cShade; uniform vec3 uPodium;
        ${BACKDROP_GLSL}
        // Hücre dokusu: her karede rastgele bir çekirdek noktası; en yakın iki çekirdeğe uzaklıkların
        // farkı hücre kenarında sıfıra iner.
        vec2 seed2(vec2 p) {
          p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
          return fract(sin(p) * 43758.5453);
        }
        float tissueEdge(vec2 x) {
          vec2 n = floor(x);
          vec2 f = fract(x);
          float d1 = 8.0;
          float d2 = 8.0;
          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec2 g = vec2(float(i), float(j));
              vec2 r = g + 0.16 + 0.68 * seed2(n + g) - f;
              float d = dot(r, r);
              if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
            }
          }
          return sqrt(d2) - sqrt(d1);
        }
        void main() {
          vec3 v = normalize(vWorld - cameraPosition);
          float d = length(vWorld.xz - uPodium.xz);
          float dist = length(vWorld.xz - cameraPosition.xz);
          float R = uPodium.y;
          vec3 glow = glowColor();

          // kaidenin çevresinde ışık havuzu: koyu zemine ışık ekler, açık zemini renklendirir
          float pool = 0.13 * exp(-d * d / 13.0) + 0.035 * exp(-d * d / 110.0);
          vec3 col = mix(cFloor + glow * pool, mix(cFloor, glow, min(0.72, pool * 3.6)), uLight);

          // doku ağı: kaideden uzaklaştıkça ve ufka yaklaştıkça silinir
          float e = tissueEdge(vWorld.xz * 1.7);
          float aa = fwidth(e) * 1.25 + 0.003;
          float line = (1.0 - smoothstep(0.02, 0.02 + aa, e)) * 0.55;
          float nearK = exp(-d * 0.15);
          float farK = 1.0 - smoothstep(6.0, 22.0, dist);
          float lk = line * nearK * farK * (0.075 + 0.15 * exp(-d * d / 18.0));
          col = mix(col + mix(cLine, glow, 0.3) * lk, mix(col, cLine, min(1.0, lk * 3.8)), uLight);

          // sığ açıda fonu yansıtan parlak yüzey
          float fres = pow(1.0 - max(dot(-v, vec3(0.0, 1.0, 0.0)), 0.0), 4.0);
          col = mix(col, backdrop(normalize(reflect(v, vec3(0.0, 1.0, 0.0)))), 0.42 * fres);

          // kaidenin temas gölgesi
          col *= mix(vec3(1.0), cShade, smoothstep(R * 1.55, R * 0.98, d));
          // uzakta fonla birleşir (sonsuz fon)
          col = mix(col, backdrop(normalize(vec3(v.x, 0.0, v.z))), smoothstep(12.0, 64.0, dist));
          col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y;
  floor.renderOrder = -9;
  group.add(floor);

  // --- gösteri kaidesi: koyu görünümde eloksal, açık görünümde beyaz seramik; kehribar kakma ---
  const H = PODIUM_TOP - FLOOR_Y;
  const profile = [
    new THREE.Vector2(PODIUM_R - 0.035, 0),
    new THREE.Vector2(PODIUM_R - 0.008, -0.012),
    new THREE.Vector2(PODIUM_R, -0.04),
    new THREE.Vector2(PODIUM_R + 0.012, -H * 0.62),
    new THREE.Vector2(PODIUM_R + 0.055, -H * 0.86),
    new THREE.Vector2(PODIUM_R + 0.07, -H),
  ];
  // yüksek ve orta kalitede kaide, açık görünümde sedef gibi hafif renk oyunu yapabilen malzemeden yapılır
  const pearly = !ctx.quality.cheap;
  const podiumMat = () => (pearly ? new THREE.MeshPhysicalMaterial({ iridescenceIOR: 1.32, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 420 }) : new THREE.MeshStandardMaterial());
  const sideMat = podiumMat();
  const side = new THREE.Mesh(new THREE.LatheGeometry(profile, 96), sideMat);
  side.position.y = PODIUM_TOP;
  const topMat = podiumMat();
  const top = new THREE.Mesh(new THREE.CircleGeometry(PODIUM_R - 0.035, 96), topMat);
  top.rotation.x = -Math.PI / 2;
  top.position.y = PODIUM_TOP;
  // kaidenin altında ince bir ışık şeridi: rengi hücrenin ne kadarının kurulduğunu izler
  const stripMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const strip = new THREE.Mesh(new THREE.CylinderGeometry(PODIUM_R + 0.076, PODIUM_R + 0.076, 0.014, 96, 1, true), stripMat);
  strip.position.y = FLOOR_Y + 0.009;
  group.add(side, top, strip);

  let energy = 0;
  let alert = 0;
  let tgtE = 0;
  let tgtA = 0;
  const cStrip = new THREE.Color();
  const cStripAlert = new THREE.Color();
  const textures = {}; // görünüm adı -> kaide dokusu (ilk kullanımda çizilir)

  /** Sahneyi verilen görünümün renkleriyle boyar. */
  function setTheme(name) {
    const P = PALETTES[name].env;
    uniforms.uLight.value = P.light;
    uniforms.cDeep.value.set(P.deep);
    uniforms.cHaze.value.set(P.haze);
    uniforms.cCool.value.set(P.cool);
    uniforms.cWarm.value.set(P.warm);
    uniforms.cAlert.value.set(P.alert);
    floorUniforms.cFloor.value.set(P.floor);
    floorUniforms.cLine.value.set(P.line);
    floorUniforms.cShade.value.setRGB(...P.shade);
    sideMat.color.set(P.side.color);
    sideMat.roughness = P.side.roughness;
    sideMat.metalness = P.side.metalness;
    textures[name] = textures[name] || podiumTexture(P.tex);
    topMat.map = textures[name];
    topMat.roughness = P.top.roughness;
    topMat.metalness = P.top.metalness;
    if (pearly) {
      sideMat.iridescence = P.side.pearl;
      topMat.iridescence = P.top.pearl;
    }
    sideMat.needsUpdate = true;
    topMat.needsUpdate = true;
    cStrip.set(P.strip);
    cStripAlert.set(P.stripAlert);
    stripMat.color.copy(cStrip).lerp(cStripAlert, alert);
  }
  setTheme(themeName);

  return {
    group,
    setTheme,
    /** Işığın rengi: e 0..1 arası (hücrenin ne kadarı kuruldu), alertOn kural ihlali. */
    setEnergy(e, alertOn = false) {
      tgtE = Math.max(0, Math.min(1, e));
      tgtA = alertOn ? 1 : 0;
    },
    update(dt) {
      energy += (tgtE - energy) * Math.min(1, dt * 2.2);
      alert += (tgtA - alert) * Math.min(1, dt * 5);
      uniforms.uEnergy.value = energy;
      uniforms.uAlert.value = alert;
      stripMat.color.copy(cStrip).lerp(cStripAlert, alert);
      dome.position.copy(ctx.camera.position); // kubbe kamerayı izler: ufuk hep göz hizasında kalır
      dome.position.y = 0;
    },
  };
}
