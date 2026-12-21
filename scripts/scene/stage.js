// Sahne altyapısı: çizici, kamera, döndürme denetimi, serbest alana sığdırma,
// dokunma/sürükleme ve oyun döngüsü.
import * as THREE from '../vendor/three.bundle.min.js';
import { OrbitControls, CSS2DRenderer, CSS2DObject, RoomEnvironment } from '../vendor/three.bundle.min.js';
import * as tw from '../core/tween.js';
import { TIERS } from '../core/quality.js';
import { PALETTES } from './palette.js';

/** Panel bu koşulda sağda (denetçi olarak) durur; değilse altta sayfa olarak açılır. style.css ile aynı koşul. */
export const SIDE_QUERY = '(min-aspect-ratio: 1/1) and (min-width: 620px), (min-width: 1100px)';

export function makeLabel(html, cls = '') {
  const el = document.createElement('div');
  el.className = 'lbl ' + cls;
  el.innerHTML = html;
  return new CSS2DObject(el);
}

/** Nesneyi ve içindeki etiketlerin DOM öğelerini sahneden kaldırır. */
export function removeDeep(obj) {
  obj.traverse((o) => {
    if (o.isCSS2DObject && o.element && o.element.parentNode) o.element.parentNode.removeChild(o.element);
  });
  if (obj.parent) obj.parent.remove(obj);
}

export function createStage({ stage, canvas, topbar, panel, hud, tier, manual = false, theme = 'dark' }) {
  const q = { tier, ...TIERS[tier] };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: q.aa, alpha: false, powerPreference: 'high-performance' });
  let pixelRatio = Math.min(window.devicePixelRatio || 1, q.prMax);
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  if (q.shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
  }

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // stüdyo ışıkları: önden ana ışık, soldan dolgu, arkadan nesneleri fondan ayıran kenar ışığı
  // (renk ve şiddetleri görünüme göre palette.js belirler)
  const hemi = new THREE.HemisphereLight();
  const key = new THREE.DirectionalLight();
  key.position.set(2.6, 6.2, 5.2);
  const fill = new THREE.DirectionalLight();
  fill.position.set(-4.5, 2.2, 3);
  const rim = new THREE.DirectionalLight();
  rim.position.set(-1.5, 3.2, -5);
  scene.add(hemi, key, fill, rim);
  /** Işıkları verilen görünüme göre ayarlar. */
  const setTheme = (name) => {
    const L = PALETTES[name].lights;
    hemi.color.set(L.hemi[0]);
    hemi.groundColor.set(L.hemi[1]);
    hemi.intensity = L.hemi[2];
    key.color.set(L.key[0]);
    key.intensity = L.key[1];
    fill.color.set(L.fill[0]);
    fill.intensity = L.fill[1];
    rim.color.set(L.rim[0]);
    rim.intensity = L.rim[1];
    scene.environmentIntensity = L.env;
    renderer.toneMappingExposure = L.exposure;
  };
  setTheme(theme);
  if (q.shadows) {
    key.castShadow = true;
    key.shadow.mapSize.set(q.shadows, q.shadows);
    const c = key.shadow.camera;
    c.left = -3.2;
    c.right = 3.2;
    c.top = 3.6;
    c.bottom = -2.4;
    c.near = 1;
    c.far = 16;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 6;
    key.shadow.intensity = 0.42;
  }

  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 300);
  camera.position.set(0.6, 1.4, 8);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.enablePan = false;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.8;
  // Maket bir kâsedir: çevresinde tam tur dönülür, tepeden bakılabilir; zeminin altına inilmez.
  controls.minAzimuthAngle = -Infinity;
  controls.maxAzimuthAngle = Infinity;
  controls.minPolarAngle = 0.3;
  controls.maxPolarAngle = 1.42;

  const labels = new CSS2DRenderer();
  labels.domElement.className = 'labels';
  stage.insertBefore(labels.domElement, topbar);

  const ctx = {
    THREE,
    scene,
    camera,
    controls,
    renderer,
    quality: q,
    lowPower: false,
    t: 0,
    view: { x0: 0, y0: 0, x1: 1, y1: 1, W: 1, H: 1, side: false },
    onResize: [],
    updaters: [],
    key,
    setTheme,
  };

  // ---------- dokunma ve sürükleme ----------
  const pickables = [];
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const inScene = (o) => {
    for (let p = o; p; p = p.parent) {
      if (!p.visible) return false;
      if (p === scene) return true;
    }
    return false;
  };
  const setRay = (x, y) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray;
  };
  function hit(x, y) {
    setRay(x, y);
    let best = null; // ışının ilk değdiği nesne
    let deep = null; // yarı saydam bir nesnenin içindeki en yakın nesne
    let last = null; // yedek alan: ışın başka hiçbir nesneye değmiyorsa
    for (const p of pickables) {
      if (!inScene(p.obj)) continue;
      if (p.when && !p.when()) continue;
      const h = ray.intersectObject(p.obj, true)[0];
      if (!h) continue;
      const c = { d: h.distance, p };
      if (p.fallback) {
        if (!last || c.d < last.d - 1e-6) last = c;
        continue;
      }
      if (!best || c.d < best.d - 1e-6) best = c;
      if (p.deep && (!deep || c.d < deep.d - 1e-6)) deep = c;
    }
    // soft: yarı saydam yüzey (jöle). Önde olsa bile içindeki (deep) nesne seçilir.
    const win = best && best.p.soft && deep ? deep : best || last;
    return win && win.p;
  }
  /** Dokunulabilir nesne: fn dokunuşta çalışır. opts: when, soft (yarı saydam), deep (yarı saydamın içinde), fallback (yedek alan) */
  ctx.pick = (obj, fn, opts = {}) => pickables.push({ obj, fn, ...opts });
  /** Sürüklenebilir nesne. opts: targets, onStart, onOver, onCancel, onTap, when */
  ctx.drag = (obj, opts = {}) => pickables.push({ obj, fn: opts.onTap || null, drag: opts, when: opts.when });
  ctx.unpick = (obj) => {
    for (let i = pickables.length - 1; i >= 0; i--) if (pickables[i].obj === obj) pickables.splice(i, 1);
  };

  let dragging = null;
  let flying = false;
  const plane = new THREE.Plane();
  const hitPt = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const world = new THREE.Vector3();

  /** Dünya noktasını ekran pikseline çevirir (verilen vektörü değiştirmez). */
  const sv = new THREE.Vector3();
  ctx.toScreen = (v) => {
    const r = canvas.getBoundingClientRect();
    sv.copy(v).project(camera);
    return [r.left + ((sv.x + 1) / 2) * r.width, r.top + ((1 - sv.y) / 2) * r.height];
  };

  stage.addEventListener(
    'pointerdown',
    (e) => {
      if (e.target !== canvas) return;
      const p = hit(e.clientX, e.clientY);
      if (!p || !p.drag) return;
      e.stopPropagation();
      e.preventDefault();
      // tutulan alan (ör. kart) ile taşınan parça (ör. kartın oku) ayrı olabilir
      const obj = (typeof p.drag.handle === 'function' ? p.drag.handle() : p.drag.handle) || p.obj;
      const start = obj.getWorldPosition(new THREE.Vector3());
      camera.getWorldDirection(tmp);
      // sürükleme düzlemi kameraya bakar ve nesnenin önünden geçer
      plane.setFromNormalAndCoplanarPoint(tmp.clone().negate(), start.clone().addScaledVector(tmp, -(p.drag.lift || 0)));
      if (!setRay(e.clientX, e.clientY).intersectPlane(plane, hitPt)) return;
      offset.copy(start).addScaledVector(tmp, -(p.drag.lift || 0)).sub(hitPt);
      dragging = { p, o: p.drag, obj, home: obj.position.clone(), x: e.clientX, y: e.clientY, moved: false, over: null };
      controls.enabled = false;
      canvas.style.cursor = 'grabbing';
    },
    true,
  );

  window.addEventListener('pointermove', (e) => {
    const d = dragging;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    if (!d.moved) {
      d.moved = true;
      if (d.o.onStart) d.o.onStart(d.obj);
    }
    if (!setRay(e.clientX, e.clientY).intersectPlane(plane, hitPt)) return;
    world.copy(hitPt).add(offset);
    d.obj.position.copy(d.obj.parent.worldToLocal(tmp.copy(world)));
    // en yakın hedef (ekran uzaklığına göre)
    let best = null;
    let bestK = 1;
    for (const t of d.o.targets || []) {
      if (t.when && !t.when()) continue;
      t.obj.getWorldPosition(tmp);
      const [sx, sy] = ctx.toScreen(tmp);
      tmp.x += t.half || 0.15;
      const [ex] = ctx.toScreen(tmp);
      const radius = Math.max(26, Math.abs(ex - sx) * 1.05);
      const k = Math.hypot(sx - e.clientX, sy - e.clientY) / radius;
      if (k < bestK) {
        bestK = k;
        best = t;
      }
    }
    if (best !== d.over) {
      d.over = best;
      if (d.o.onOver) d.o.onOver(best, d.obj);
    }
  });

  const endDrag = (cancelled) => {
    const d = dragging;
    if (!d) return;
    dragging = null;
    controls.enabled = !flying;
    canvas.style.cursor = '';
    if (!d.moved) {
      if (!cancelled && d.p.fn) d.p.fn();
      return;
    }
    if (d.over && !cancelled) {
      if (d.o.onOver) d.o.onOver(null, d.obj);
      d.over.onDrop(d.obj, d.home);
      return;
    }
    if (d.o.onCancel) d.o.onCancel(d.obj, d.home);
  };
  window.addEventListener('pointerup', () => endDrag(false));
  window.addEventListener('pointercancel', () => endDrag(true));

  // kısa dokunuş: sürüklenmeyen nesneler
  let down = null;
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const dt = performance.now() - down.t;
    down = null;
    if (dist > 8 || dt > 500) return;
    const p = hit(e.clientX, e.clientY);
    if (p && !p.drag && p.fn) p.fn();
  });
  let lastHover = 0;
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || down || dragging) return;
    const n = performance.now();
    if (n - lastHover < 80) return;
    lastHover = n;
    const p = hit(e.clientX, e.clientY);
    canvas.style.cursor = p ? (p.drag ? 'grab' : 'pointer') : '';
    if (ctx.onHover) ctx.onHover(p ? p.obj : null);
  });

  // ---------- serbest alana sığdırma ----------
  const mq = matchMedia(SIDE_QUERY);
  let hudH = 0;
  let currentCam = null;

  function distanceFor(cam) {
    const v = ctx.view;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fy = (v.y1 - v.y0) / v.H;
    const fx = (v.x1 - v.x0) / v.W;
    const dy = cam.box[1] / 2 / (t * fy);
    const dx = cam.box[0] / 2 / (t * camera.aspect * fx);
    return Math.max(dy, dx) * 1.04 + (cam.box[2] || 0) / 2;
  }

  function layout() {
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    labels.setSize(W, H);
    camera.aspect = W / H;
    const sr = stage.getBoundingClientRect();
    const top = topbar.getBoundingClientRect().bottom - sr.top + 6;
    const side = mq.matches;
    const pr = panel.getBoundingClientRect();
    // geniş ekranda panel sağdadır; dar ekranda alttan açılan sayfanın üstü serbest alandır
    const rects = side ? [{ x0: 0, x1: pr.left - sr.left - 10, y0: top, y1: H - 8 }] : [{ x0: 0, x1: W, y0: top, y1: pr.top - sr.top - 6 }];
    const hasHud = !hud.hidden;
    let best = null;
    for (const r of rects) {
      const hx = r.x0 + 10;
      const hw = Math.max(0, r.x1 - r.x0 - 20);
      let hh = 0;
      if (hasHud) {
        hud.style.left = `${hx}px`;
        hud.style.top = `${r.y0}px`;
        hud.style.width = `${hw}px`;
        hh = hud.offsetHeight + 8;
      }
      const free = { x0: r.x0, x1: r.x1, y0: r.y0 + hh, y1: r.y1, hud: [hx, r.y0, hw] };
      const w = free.x1 - free.x0;
      const h = free.y1 - free.y0;
      const score = w <= 0 || h <= 0 ? 0 : currentCam ? Math.min(w / currentCam.box[0], h / currentCam.box[1]) : Math.min(w, h);
      if (!best || score > best.score) best = { free, score };
    }
    const f = best.free;
    if (hasHud) {
      // ada, üstteki bölüm seçicisiyle aynı eksende, ekranın ortasında durur; panele değecekse serbest alanın ortasına geçer
      const iw = hud.firstElementChild ? hud.firstElementChild.offsetWidth : 0;
      const cx = (f.x0 + f.x1) / 2; // maketin durduğu sahne alanının ortası (üstteki bölüm seçicisiyle aynı eksen)
      const fits = cx - iw / 2 >= f.x0 + 10 && cx + iw / 2 <= f.x1 - 10;
      const hw = fits ? Math.min(2 * (cx - 10), 2 * (W - cx - 10)) : f.hud[2];
      hud.style.left = `${fits ? cx - hw / 2 : f.hud[0]}px`;
      hud.style.top = `${f.hud[1]}px`;
      hud.style.width = `${hw}px`;
    }
    // oynatıcı (Öğren) maketin altında durur: serbest alan onun boyu kadar kısalır, maket örtülmez
    const player = stage.querySelector('#player');
    const pH = player && !player.hidden ? player.offsetHeight + 16 : 0;
    stage.style.setProperty('--pb', `${H - f.y1 + 8}px`);
    f.y1 -= pH;
    hudH = hasHud ? hud.offsetHeight : 0;
    ctx.view = { x0: f.x0, y0: f.y0, x1: f.x1, y1: Math.max(f.y0 + 40, f.y1), W, H, side };
    const v = ctx.view;
    stage.style.setProperty('--vx0', `${v.x0}px`);
    stage.style.setProperty('--vxc', `${(v.x0 + v.x1) / 2}px`);
    // durum adasının üstünden serbest alanın altına uzaklık: dar ekranda uyarı buraya, sayfanın hemen üstüne açılır
    stage.style.setProperty('--hud-span', `${Math.round(v.y1 - f.hud[1])}px`);
    stage.style.setProperty('--vy1', `${H - v.y1}px`);
    // etiket boyu sahnenin ekrandaki ölçeğini izler (maket büyüdükçe yazılar da büyür)
    const box = currentCam ? currentCam.box : [2.6, 3, 0];
    const ppu = Math.min((v.x1 - v.x0) / box[0], (v.y1 - v.y0) / box[1]) / 1.04;
    const ls = Math.max(0.78, Math.min(2.5, ppu * 0.0062));
    labels.domElement.style.setProperty('--ls', ls.toFixed(3));
    camera.setViewOffset(W, H, W / 2 - (v.x0 + v.x1) / 2, H / 2 - (v.y0 + v.y1) / 2, W, H);
    camera.updateProjectionMatrix();
    for (const fn of ctx.onResize) fn(W, H, v);
  }
  ctx.layout = layout;

  /** Kamerayı adımın görüş tanımına uçurur. cam: { dir, target, box:[en, boy, derinlik] } */
  function fly(cam, instant = false) {
    if (!cam) return;
    currentCam = cam;
    const target = new THREE.Vector3(...cam.target);
    const dist = distanceFor(cam);
    const pos = target.clone().addScaledVector(new THREE.Vector3(...cam.dir).normalize(), dist);
    controls.minDistance = dist * 0.55;
    controls.maxDistance = dist * 1.9;
    const done = () => {
      flying = false;
      controls.enabled = !dragging;
      controls.update();
    };
    tw.clearScope('fly');
    if (instant || tw.isQuick()) {
      camera.position.copy(pos);
      controls.target.copy(target);
      done();
      return;
    }
    flying = true;
    controls.enabled = false;
    const p0 = camera.position.clone();
    const t0 = controls.target.clone();
    const s = { k: 0 };
    tw.to(s, { k: 1 }, {
      dur: 1.1,
      ease: tw.ease.cubicInOut,
      scope: 'fly',
      onUpdate: () => {
        camera.position.lerpVectors(p0, pos, s.k);
        controls.target.lerpVectors(t0, target, s.k);
        camera.lookAt(controls.target);
      },
      onDone: done,
    });
  }
  ctx.fly = fly;
  /** Serbest alan değişince yeniden sığdırır; kullanıcının verdiği bakış açısı ve yakınlık korunur. */
  ctx.refit = () => {
    if (!currentCam || flying) {
      layout();
      fly(currentCam, true);
      return;
    }
    const off = camera.position.clone().sub(controls.target);
    const zoom = off.length() / distanceFor(currentCam);
    layout();
    const target = new THREE.Vector3(...currentCam.target);
    const fit = distanceFor(currentCam);
    controls.minDistance = fit * 0.55;
    controls.maxDistance = fit * 1.9;
    camera.position.copy(target).addScaledVector(off.normalize(), fit * Math.max(0.55, Math.min(1.9, zoom)));
    controls.target.copy(target);
    controls.update();
  };

  new ResizeObserver(() => {
    if (Math.abs(hud.offsetHeight - hudH) < 2) return;
    ctx.refit();
  }).observe(hud);
  new ResizeObserver(() => ctx.refit()).observe(stage);
  new ResizeObserver(() => ctx.refit()).observe(panel);

  // ---------- döngü ----------
  // giriş ekranında kamera hafifçe salınır; kullanıcı sahneye dokununca durur
  ctx.sway = 0;
  let swayPrev = 0;
  let touched = false;
  controls.addEventListener('start', () => {
    touched = true;
  });
  ctx.resetSway = () => {
    swayPrev = 0;
    touched = false;
  };
  const up = new THREE.Vector3(0, 1, 0);
  function tick(dt) {
    ctx.t += dt;
    tw.update(dt);
    if (ctx.sway && !flying && !touched && !dragging && !tw.isQuick()) {
      const a = Math.sin(ctx.t * 0.32) * ctx.sway;
      const off = camera.position.clone().sub(controls.target).applyAxisAngle(up, a - swayPrev);
      swayPrev = a;
      camera.position.copy(controls.target).add(off);
    }
    if (!flying) controls.update(dt);
    for (const fn of ctx.updaters) fn(dt, ctx.t);
  }
  function draw() {
    renderer.render(scene, camera);
    labels.render(scene, camera);
  }
  ctx.tick = tick;
  ctx.draw = draw;

  let running = false;
  let last = 0;
  let lastFrame = 0;
  let acc = 0;
  let frames = 0;
  function frame(ts) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (q.fps < 60 && ts - lastFrame < 1000 / q.fps - 4) return;
    lastFrame = ts;
    const dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    tick(dt);
    draw();
    // kare hızı düşükse önce çözünürlük, sonra süslemeler kısılır
    acc += dt;
    frames++;
    if (acc > 2.5) {
      const fps = frames / acc;
      if (fps < (q.fps < 60 ? 22 : 36)) {
        if (pixelRatio > q.prMin + 0.01) {
          pixelRatio = Math.max(q.prMin, pixelRatio - 0.25);
          renderer.setPixelRatio(pixelRatio);
          layout();
        } else if (!ctx.lowPower) {
          ctx.lowPower = true;
          q.fps = 30;
          if (ctx.onLowPower) ctx.onLowPower();
        }
      }
      acc = 0;
      frames = 0;
    }
  }
  ctx.start = () => {
    if (running || manual) return;
    running = true;
    last = lastFrame = performance.now();
    requestAnimationFrame(frame);
  };
  ctx.stop = () => {
    running = false;
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) ctx.stop();
    else ctx.start();
  });
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      ctx.stop();
      document.body.classList.add('lost');
    },
    false,
  );
  canvas.addEventListener('webglcontextrestored', () => location.reload(), false);

  return ctx;
}
