// Bölümlerin ortak yardımcıları: gösterge eşitleme, görünüm (kesit / katmanlar / kapalı), sahne içi
// kısa notlar, yapılar ve hücreler tablosu ve otomatik gösterim.
import * as THREE from '../vendor/three.bundle.min.js';
import * as tw from '../core/tween.js';
import { sfx } from '../core/audio.js';
import { makeLabel, removeDeep } from '../scene/stage.js';
import { glowSprite } from '../scene/environment.js';
import { VIEW } from '../scene/cell.js';
import { CELLS, CELL_KEYS, STRUCT, STRUCT_KEYS, TIP_AD, tipOf } from '../data/cells.js';
import { ROUTE_TEXT, TABLE } from '../data/content.js';
import * as K from '../ui/kit.js';

/** Bütün adımların kullandığı kamera görüşü; dir ile farklı açılardan bakılır.
 *  Hedef ve kutu, maketin o anki görünümünden (olağan / kapaklar havada) okunur. */
export const camOf = (dir = [0.26, 0.6, 1]) => ({
  dir,
  get target() {
    return VIEW.target;
  },
  get box() {
    return VIEW.box;
  },
});

/** Durum adasının içeriği: hücrenin katman simgesi, adı, yerleşen yapı sayısı ve (DNA yerleşince) türü. */
export function dizHtml(D, unknown = false, walk = null) {
  const id = D.cellId();
  const c = CELLS[id];
  const list = D.config().yapilar;
  const tip = unknown ? null : tipOf(list);
  const on = {};
  for (const k of c.katmanlar) on[k] = list.includes(k);
  // katman gezintisinde sayaç durağı gösterir (2 / 6) ve yanında o durağın adı yazar
  const count = walk ? `${walk.i + 1} / ${walk.n}` : unknown ? '?' : `${list.length} / ${c.yapilar.length}`;
  return (
    `<span class="is-cell">${K.cellGlyph(id, on)}<b>${c.kisa}</b></span>` +
    `<span class="is-cf${walk ? ' walk' : ''}">${count}</span>` +
    (walk ? `<span class="is-tip walk"${walk.k ? ` data-k="${walk.k}"` : ''}>${walk.label}</span>` : tip ? `<span class="is-tip">${TIP_AD[tip]}</span>` : '')
  );
}
/** Katman gezintisindeki durağın adı ve katmanı. */
export function layerStopInfo(app, k) {
  const L = app.D.layers();
  if (k <= 0) return { label: 'Bütün hücre', k: null };
  if (k <= L.length) return { label: STRUCT[L[k - 1]].ad, k: L[k - 1] };
  return { label: 'İç yapılar', k: null };
}

/** Maketin durumuna göre durum adasını ve rozetleri günceller. */
export function sync(app, { blink = [], lights = null } = {}) {
  const { D, H } = app;
  const n = D.count();
  H.setDiz(dizHtml(D));
  const st = n ? 'ok' : 'idle';
  H.lights(lights || { katman: st, tur: st, gorev: st }, n ? blink : []);
  D.setAlert(false);
}

// ---------- sahne içi notlar ----------
const captions = new Set();
/** Yapının üstünde kısa süre görünen açıklama etiketi. secs 0 ise kaldırılana kadar durur. */
export function caption(app, key, text, secs = 2.2, where = 'top', cls = 'tip') {
  const host = app.D.labelHost(key, where);
  const l = makeLabel(text, cls);
  l.position.copy(host.pos);
  host.parent.add(l);
  captions.add(l);
  if (secs) {
    tw.after(secs, () => {
      if (captions.delete(l)) removeDeep(l);
    });
  }
  return l;
}
/** Ekrandaki bütün açıklama etiketlerini kaldırır (adım, gösterim ya da görünüm değişince). */
export function clearCaptions() {
  for (const l of captions) removeDeep(l);
  captions.clear();
}

/**
 * Maketin görünümü. kesit: kapaklar açık, içi görünür. katman: kapaklar dıştan içe kalkıp havada durur
 * ve her katmanın adı yanında yazar. kapali: hücre bütün görünür.
 */
export function setView(app, mode, instant = false) {
  const { D } = app;
  clearCaptions();
  tw.clearScope('view');
  app.viewMode = mode;
  // Öğren'de kapaklar daha ağır ve birer birer açılır
  const slow = app.current && app.current().id === 'ogren' ? { dur: 1.68, stagger: 0.67 } : {};
  if (mode === 'katman') D.setPeel(99, { hover: true, instant, ...slow });
  else D.setOpen(mode !== 'kapali', { instant, ...slow });
  if (mode === 'katman') {
    const show = () => {
      D.layers().forEach((key) => {
        const l = caption(app, key, STRUCT[key].ad, 0, 'lid', 'tip katman');
        l.element.dataset.k = key;
      });
    };
    if (instant) show();
    else tw.after(slow.dur ? 1.25 : 0.5, show, 'view');
  }
  const want = mode === 'katman' ? 'tall' : 'normal';
  if (VIEW.mode !== want) {
    VIEW.set(want);
    app.reframe(instant);
  }
}

/** Adım değişirken maketi olağan görünüme (kesit) anında döndürür; kamerayı oynatmaz. */
export function resetView(app) {
  clearCaptions();
  tw.clearScope('view');
  app.viewMode = 'kesit';
  app.D.setOpen(true, { instant: true });
  VIEW.set('normal');
}

/**
 * Katman gezintisi: seçili hücre durakları dıştan içe izler.
 * 0: bütün hücre (kapalı), 1..L: dıştan içe her katmanın kapağı kalkar ve havada adıyla durur, L+1: iç yapılar (kesit).
 */
export function layerStops(app) {
  return app.D.layers().length + 2;
}
export function showLayerStop(app, k) {
  const { D } = app;
  const L = D.layers();
  clearCaptions();
  tw.clearScope('view');
  const slow = { dur: 1.4, stagger: 0.28 }; // katman gezintisi: ağır geçiş
  let want = 'normal';
  if (k <= 0) {
    app.viewMode = 'kapali';
    D.setOpen(false, slow);
    D.highlight(null);
    tw.after(0.7, () => caption(app, 'sito', 'Bütün hücre', 0, 'top', 'tip'), 'view');
  } else if (k <= L.length) {
    app.viewMode = 'katman';
    want = 'tall';
    D.setPeel(k, { hover: true, ...slow });
    D.highlight([L[k - 1]]);
    tw.after(1.0, () => {
      for (let i = 0; i < k; i++) {
        const l = caption(app, L[i], STRUCT[L[i]].ad, 0, 'lid', 'tip katman');
        l.element.dataset.k = L[i];
        if (i === k - 1) l.element.classList.add('cur');
      }
    }, 'view');
  } else {
    app.viewMode = 'kesit';
    D.setOpen(true, slow);
    D.highlight(null);
    tw.after(1.25, () => caption(app, 'sito', 'İç yapılar', 0, 'top', 'tip'), 'view');
  }
  // adadaki sayaç durağı gösterir: "3 / 6 · Hücre duvarı"
  const n = L.length + 2;
  const name = k <= 0 ? 'Bütün hücre' : k <= L.length ? STRUCT[L[k - 1]].ad : 'İç yapılar';
  const id = D.cellId();
  app.H.setDiz(
    `<span class="is-cell">${K.cellGlyph(id)}<b>${CELLS[id].kisa}</b></span>` +
      `<span class="is-cf">${Math.max(0, k) + 1} / ${n}</span><span class="is-tip">${name}</span>`,
  );
  if (VIEW.mode !== want) {
    VIEW.set(want);
    app.reframe(false);
  }
}

// ---------- yapılar ve hücreler tablosu ----------
/**
 * Hangi yapı hangi hücrede var. onCell verilirse hücre adları düğmedir (maket o hücreye kurulur);
 * yapı adına dokununca görevi tablonun altında yazar. update(D), geçerli hücreyi ve yerleşen yapıları işaretler.
 */
export function buildTable({ onCell = null, onRow = null } = {}) {
  const el = K.h('div', 'group tbl-box');
  const table = K.h('table', 'tbl');
  const cap = K.h('p', 'pt-cap', onCell ? '' : TABLE.not);
  const head = K.h('tr');
  head.appendChild(K.h('td'));
  const cols = CELL_KEYS.map((id, i) => {
    const th = K.h('th');
    th.scope = 'col';
    if (onCell) {
      const b = K.h('button', 'tbl-c', CELLS[id].kisa);
      b.type = 'button';
      b.setAttribute('aria-label', `${CELLS[id].ad}: maketi bu hücreye kur`);
      b.addEventListener('click', () => {
        sfx.play('click');
        onCell(i);
      });
      th.appendChild(b);
    } else {
      th.textContent = CELLS[id].kisa;
    }
    head.appendChild(th);
    return th;
  });
  const thead = K.h('thead');
  thead.appendChild(head);
  const body = K.h('tbody');
  const rows = {};
  for (const key of STRUCT_KEYS) {
    const tr = K.h('tr');
    const th = K.h('th');
    th.scope = 'row';
    const b = K.h('button', 'tbl-r', STRUCT[key].ad);
    b.type = 'button';
    b.addEventListener('click', () => {
      sfx.play('click');
      for (const k in rows) rows[k].tr.classList.toggle('sel', k === key);
      cap.innerHTML = `<b>${STRUCT[key].ad}</b> ${STRUCT[key].is}`;
      if (onRow) onRow(key);
    });
    th.appendChild(b);
    tr.appendChild(th);
    const tds = CELL_KEYS.map((id) => {
      const has = CELLS[id].yapilar.includes(key);
      const td = K.h('td', has ? 'has' : '', `<i aria-hidden="true"></i><span class="vh">${has ? TABLE.var : TABLE.yok}</span>`);
      tr.appendChild(td);
      return td;
    });
    rows[key] = { tr, tds };
    body.appendChild(tr);
  }
  table.append(thead, body);
  el.appendChild(table);
  return {
    el,
    cap,
    /** Geçerli hücrenin sütununu ve o hücrede yerleşmiş yapıları işaretler. */
    update(D, baseText = '') {
      const ci = CELL_KEYS.indexOf(D.cellId());
      cols.forEach((th, i) => th.classList.toggle('cur', i === ci));
      for (const key in rows) {
        rows[key].tds.forEach((td, i) => {
          td.classList.toggle('cur', i === ci);
          td.classList.toggle('on', i === ci && D.has(key));
        });
        rows[key].tr.classList.remove('sel');
      }
      cap.innerHTML = baseText;
    },
  };
}

// ---------- otomatik gösterim ----------
/**
 * Zamanlanmış gösterim kuyruğu. Adımlar art arda eklenir, update(dt) ile oynar;
 * loop() verilirse kuyruk bitince yeniden kurulur.
 * sound: kural ihlali sesleri; chime: her yapıda nota.
 */
export function createDemo(app, { sound = false, chime = false, pace = 1 } = {}) {
  const { D, H } = app;
  let queue = [];
  let all = []; // bir turun bütün adımları (sahneye atlamak için)
  let scenes = []; // { t, id, label }: her hücre değişimi bir sahne başlatır
  let t = 0;
  let t0 = 0;
  let clock = 0;
  let builder = null;
  let bead = null;
  let paused = false;
  let lastScene = -2;
  const P = pace;
  const at = (delay, fn) => {
    t += delay * P;
    queue.push({ t, fn });
  };
  const sceneAt = () => {
    let k = -1;
    for (let i = 0; i < scenes.length; i++) if (scenes[i].t <= clock + 1e-6) k = i;
    return k;
  };
  const changed = () => api.onChange && api.onChange(api);
  /** Gösterimlerde yapının yola çıktığı nokta: hücrenin sağ üst önü. */
  const source = () => D.point(1.25, 1.05, 0.7);
  const dropBead = () => {
    if (!bead) return;
    removeDeep(bead);
    bead = null;
  };
  const api = {
    at,
    wait: (sec) => at(sec, () => {}),
    /**
     * Hücreyi getirir: kurallara uygun ilk n yapıyla ve verilen görünümle. Her çağrı bir sahne başlatır.
     * Eski hücre küçülerek çekilir, yenisi yumuşakça büyüyerek gelir.
     */
    cell(id, { n = 0, view = 'kesit', delay = 0.3, label = '' } = {}) {
      at(delay, () => {
        tw.clearScope('demo');
        dropBead();
        clearCaptions();
        D.highlight(null);
        const g = D.cells[D.cellId()].g;
        tw.kill(g.scale);
        tw.to(g.scale, { x: 0.82, y: 0.82, z: 0.82 }, { dur: 0.42, ease: tw.ease.cubicIn, scope: 'demo' });
      });
      scenes.push({ t, id, label });
      const swap = () => {
        D.setCell(id);
        D.fillTo(n);
        D.highlight(null);
        setView(app, view, true);
        sync(app);
        const g = D.cells[id].g;
        tw.kill(g.scale);
        tw.fromTo(g.scale, { x: 0.82, y: 0.82, z: 0.82 }, { x: 1, y: 1, z: 1 }, { dur: 0.7, ease: tw.ease.cubicOut });
      };
      t += 0.44;
      queue.push({ t, fn: swap });
      return api;
    },
    /** Kurallara uygun sıradaki n yapıyı koyar. */
    fill(n = 1, gap = 0.5, { blink = true } = {}) {
      for (let i = 0; i < n; i++) {
        at(gap, () => {
          const mv = D.nextMove();
          if (!mv) return;
          D.put(mv.key, source(), 0.42 * Math.min(P, 1.4));
          tw.after(0.3, () => D.burst(mv.key, true), 'demo');
          if (chime) sfx.play('yapi', D.count() - 1, STRUCT[mv.key].tur !== 'ic');
          sync(app, { blink: blink ? ['katman', 'tur', 'gorev'] : [] });
        });
      }
      return api;
    },
    /** Kural dışı bir yerleştirme dener: rozet kırmızı yanar, yapı kısa süre durur ve geri döner. */
    wrong(key, text, hold = 2.4) {
      let rec = null;
      at(0.7, () => {
        const res = D.check(key);
        if (res.ok || res.full) return;
        const valid = dizHtml(D);
        rec = D.tryWrong(key, source(), res, 0.42);
        if (!rec) return;
        tw.after(0.3, () => D.burst(key, false), 'demo');
        const st = {};
        res.viol.forEach((k) => (st[k] = 'bad'));
        H.lights(st, res.viol);
        H.setDiz(valid, true);
        D.setAlert(true);
        if (sound) sfx.play('yanlis');
        if (text) tw.after(0.5, () => caption(app, key, text, (hold - 0.5) * P), 'demo');
      });
      at(hold, () => {
        if (!rec) return;
        D.returnWrong(rec, source(), 0.36);
        tw.after(0.38, () => sync(app), 'demo');
      });
      at(0.6, () => {});
      return api;
    },
    view(mode, delay = 0.4) {
      at(delay, () => setView(app, mode));
      return api;
    },
    /** Verilen yapılar parlar, ötekiler solar. */
    hi(keys, delay = 0.5) {
      at(delay, () => D.highlight(keys));
      return api;
    },
    note(key, text, secs = 2.2, where = 'top') {
      at(0.05, () => caption(app, key, text, secs * P, where));
      return api;
    },
    /** Bir proteinin yolu: ribozomdan endoplazmik retikuluma, Golgi aygıtına ve hücre zarına. */
    travel(stay0 = 1.5) {
      const hop = 0.9 * P;
      const stay = stay0 * P;
      at(0.5, () => {
        const stops = D.route();
        if (!stops) return;
        dropBead();
        bead = new THREE.Mesh(new THREE.SphereGeometry(0.05, 18, 12), new THREE.MeshBasicMaterial({ color: 0xffe9a8, toneMapped: false }));
        bead.add(glowSprite(0xffc04a, 0.42, 0.85));
        bead.renderOrder = 8;
        bead.position.copy(stops[0].at);
        app.stage.scene.add(bead);
        stops.forEach((s, i) => {
          const start = i * (hop + stay);
          tw.after(start, () => {
            if (!bead) return;
            D.highlight(stops.slice(0, i + 1).map((x) => x.key));
            caption(app, s.key, ROUTE_TEXT[s.key], stay + 0.3);
            if (sound) sfx.play('ustunde');
          }, 'demo');
          const next = stops[i + 1];
          if (!next) return;
          tw.after(start + stay, () => {
            if (!bead) return;
            const k = { v: 0 };
            tw.to(k, { v: 1 }, {
              dur: hop,
              ease: tw.ease.cubicInOut,
              scope: 'demo',
              onUpdate: () => {
                if (!bead) return;
                bead.position.lerpVectors(s.at, next.at, k.v);
                bead.position.y += 1.2 * k.v * (1 - k.v);
              },
            });
          }, 'demo');
        });
      });
      at(4 * stay0 + 3 * 0.9 + 0.4, () => {
        dropBead();
        D.highlight(null);
      });
      return api;
    },
    /** Kuyruğu sıfırlayıp build(api) ile yeniden kurar; bittiğinde baştan oynatır. */
    loop(build) {
      builder = build;
      api.restart();
    },
    restart() {
      tw.clearScope('demo');
      clearCaptions();
      dropBead();
      queue = [];
      scenes = [];
      t = t0 = clock;
      if (builder) {
        builder(api);
        at(0.01, () => api.restart());
      }
      all = queue.slice();
      lastScene = -2;
      changed();
    },
    stop() {
      tw.clearScope('demo');
      tw.clearScope('view');
      clearCaptions();
      dropBead();
      builder = null;
      queue = [];
      scenes = [];
      changed();
    },
    /** Gösterimi k. sahnenin başından oynatır. */
    seek(k) {
      const s = scenes[k];
      if (!s) return;
      tw.clearScope('demo');
      dropBead();
      clock = s.t - 1e-4;
      queue = all.filter((it) => it.t >= s.t - 1e-6);
      if (paused) {
        // durdurulmuşken: sahnenin hücresi gelir, gösterim kendiliğinden ilerlemez
        const end = s.t + 0.45;
        while (queue.length && queue[0].t <= end) queue.shift().fn();
        clock = end;
      }
      lastScene = -2;
      changed();
    },
    /** id hücresinin ilk sahnesine geçer; o hücre bu gösterimde yoksa false. */
    seekCell(id) {
      const k = scenes.findIndex((s) => s.id === id);
      if (k < 0) return false;
      api.seek(k);
      return true;
    },
    setPaused(p) {
      paused = !!p;
      changed();
    },
    isPaused: () => paused,
    scenes: () => scenes,
    scene: () => sceneAt(),
    /** Etkin sahnenin ne kadarının oynandığı (0..1). */
    progress() {
      const k = sceneAt();
      if (k < 0) return 0;
      const end = k + 1 < scenes.length ? scenes[k + 1].t : all.length ? all[all.length - 1].t : clock;
      return Math.max(0, Math.min(1, (clock - scenes[k].t) / Math.max(0.01, end - scenes[k].t)));
    },
    onChange: null,
    update(dt) {
      if (paused) return;
      clock += dt;
      while (queue.length && queue[0].t <= clock) queue.shift().fn();
      const k = sceneAt();
      if (k !== lastScene) {
        lastScene = k;
        changed();
      }
    },
  };
  return api;
}
