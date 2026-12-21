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
export function dizHtml(D, unknown = false) {
  const id = D.cellId();
  const c = CELLS[id];
  const list = D.config().yapilar;
  const tip = unknown ? null : tipOf(list);
  const on = {};
  for (const k of c.katmanlar) on[k] = list.includes(k);
  return (
    `<span class="is-cell">${K.cellGlyph(id, on)}<b>${c.kisa}</b></span>` +
    `<span class="is-cf">${unknown ? '?' : `${list.length} / ${c.yapilar.length}`}</span>` +
    (tip ? `<span class="is-tip">${TIP_AD[tip]}</span>` : '')
  );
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
  if (mode === 'katman') D.setPeel(99, { hover: true, instant });
  else D.setOpen(mode !== 'kapali', { instant });
  if (mode === 'katman') {
    const show = () => {
      D.layers().forEach((key) => {
        const l = caption(app, key, STRUCT[key].ad, 0, 'lid', 'tip katman');
        l.element.dataset.k = key;
      });
    };
    if (instant) show();
    else tw.after(0.5, show, 'view');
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
export function createDemo(app, { sound = false, chime = false } = {}) {
  const { D, H } = app;
  let queue = [];
  let t = 0;
  let clock = 0;
  let builder = null;
  let bead = null;
  const at = (delay, fn) => {
    t += delay;
    queue.push({ t, fn });
  };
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
    /** Hücreyi getirir: kurallara uygun ilk n yapıyla ve verilen görünümle. */
    cell(id, { n = 0, view = 'kesit', delay = 0.3 } = {}) {
      at(delay, () => {
        tw.clearScope('demo');
        dropBead();
        D.setCell(id);
        D.fillTo(n);
        D.highlight(null);
        setView(app, view, true);
        sync(app);
      });
      return api;
    },
    /** Kurallara uygun sıradaki n yapıyı koyar. */
    fill(n = 1, gap = 0.5, { blink = true } = {}) {
      for (let i = 0; i < n; i++) {
        at(gap, () => {
          const mv = D.nextMove();
          if (!mv) return;
          D.put(mv.key, source(), 0.42);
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
        if (text) tw.after(0.5, () => caption(app, key, text, hold - 0.5), 'demo');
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
      at(0.05, () => caption(app, key, text, secs, where));
      return api;
    },
    /** Bir proteinin yolu: ribozomdan endoplazmik retikuluma, Golgi aygıtına ve hücre zarına. */
    travel(stay = 1.5) {
      const hop = 0.9;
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
      at(4 * stay + 3 * hop + 0.4, () => {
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
      t = clock;
      if (builder) {
        builder(api);
        at(0.01, () => api.restart());
      }
    },
    stop() {
      tw.clearScope('demo');
      tw.clearScope('view');
      clearCaptions();
      dropBead();
      builder = null;
      queue = [];
    },
    update(dt) {
      clock += dt;
      while (queue.length && queue[0].t <= clock) queue.shift().fn();
    },
  };
  return api;
}
