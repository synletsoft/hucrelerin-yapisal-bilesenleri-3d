// Bölümler arası gezinme (üstteki bölümlü denetim), görünüm düğmesi, menü düğmesi,
// Hakkında sayfası ve durumun saklanması.
import * as tw from './core/tween.js';
import { sfx } from './core/audio.js';
import { theme } from './core/theme.js';
import { CELL_KEYS, STARTS, STRUCT, TOTAL, validState } from './data/cells.js';
import { RULE_KEYS, SECTIONS, UI } from './data/content.js';
import * as K from './ui/kit.js';
import { caption, resetView } from './sections/common.js';
import { buildDiscover } from './sections/discover.js';
import { buildPlay } from './sections/play.js';
import { buildQuiz } from './sections/quiz.js';

/** Oyunun yayındaki adresi: sayfa başka bir çerçevenin içindeyken paylaşılan bağlantı budur. */
const CANONICAL = 'https://synletsoft.github.io/hucrelerin-yapisal-bilesenleri-3d/';

const $ = (s) => document.querySelector(s);

/** Standardın ilk sürümündeki bölüm adları (eski bağlantılar için): giris, kesfet. */
const OLD_IDS = { giris: 'ogren', kesfet: 'ogren' };

/**
 * Kayıtlı durumu denetleyerek geri getirir. hist: kabul edilen hamleler (yapı adları), hücre hücre art arda;
 * cell: maketin gösterdiği hücrenin sırası. Kayıt kurallara uymuyorsa oyun baştan başlar.
 */
function restore(saved) {
  const zero = Object.fromEntries(RULE_KEYS.map((k) => [k, 0]));
  const st = { sec: 'ogren', step: 0, found: {}, hist: [], cell: 0, errs: zero, ...saved };
  st.sec = OLD_IDS[st.sec] || st.sec;
  if (!SECTIONS.some((m) => m.id === st.sec)) st.sec = 'ogren';
  if (!st.found || typeof st.found !== 'object') st.found = {};
  st.errs = { ...zero, ...(st.errs && typeof st.errs === 'object' ? st.errs : {}) };
  let ok = Array.isArray(st.hist) && st.hist.length <= TOTAL && st.hist.every((k) => typeof k === 'string' && STRUCT[k]);
  if (ok) {
    CELL_KEYS.forEach((id, i) => {
      const part = st.hist.slice(STARTS[i], STARTS[i + 1]);
      if (!validState(id, part) || (part.length < STARTS[i + 1] - STARTS[i] && st.hist.length > STARTS[i + 1])) ok = false;
    });
  }
  if (!ok) st.hist = [];
  // maket, son hamlenin yapıldığı hücreyi ya da (hücre tamamsa) bir sonrakini gösterir
  const n = st.hist.length;
  const lo = Math.max(0, CELL_KEYS.findIndex((_, i) => n <= STARTS[i + 1]));
  const hi = Math.min(CELL_KEYS.length - 1, CELL_KEYS.findIndex((_, i) => n < STARTS[i + 1]) < 0 ? CELL_KEYS.length - 1 : CELL_KEYS.findIndex((_, i) => n < STARTS[i + 1]));
  st.cell = Number.isInteger(st.cell) ? Math.max(lo, Math.min(hi, st.cell)) : lo;
  return st;
}

export function createApp({ stage, env, D, H, ui, saved = {} }) {
  const stageEl = $('#stage');
  const app = {
    stage,
    env,
    D,
    H,
    ui,
    state: restore(saved), // yeniden yüklemede geri getirilen durum (düz JSON)
    viewMode: 'kesit', // maketin görünümü: kesit | katman | kapali
    save() {},
  };

  let cur = { ci: -1, si: -1 };
  const sections = [];
  const stepNow = () => (cur.ci < 0 ? null : sections[cur.ci].steps[cur.si]);
  const indexOf = (target) => (typeof target === 'number' ? target : SECTIONS.findIndex((m) => m.id === (OLD_IDS[target] || target)));

  // ---------- bölümlü denetim ----------
  const seg = K.segmented(
    SECTIONS.map((m) => ({ v: m.id, label: m.short })),
    { value: app.state.sec, label: 'Bölümler', on: (id) => go(id, 0) },
  );
  seg.el.id = 'seg';
  seg.el.classList.add('glass');
  $('#seg-slot').replaceWith(seg.el);

  /** Bölüme (ad ya da sıra) ve adıma gider. */
  function go(target, si = 0, instant = false) {
    const ci = Math.max(0, Math.min(sections.length - 1, indexOf(target)));
    const sec = sections[ci];
    si = Math.max(0, Math.min(sec.steps.length - 1, si));
    const old = stepNow();
    if (old && old.exit) old.exit();
    tw.clearScope('step');
    const first = cur.ci < 0;
    const changed = ci !== cur.ci;
    const id = SECTIONS[ci].id;
    if (changed) {
      if (!first) sfx.play('gecis');
      try {
        if (location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id);
      } catch {
        /* çerçeve içinde adres değiştirilemeyebilir */
      }
    }
    cur = { ci, si };
    app.state.sec = id;
    app.state.step = si;
    document.body.dataset.sec = id;
    seg.set(id);
    menu.hide(false);
    H.show(true);
    H.alert(null);
    resetView(app);
    H.nav(null);
    if (id !== 'ogren' && app.director) app.director.hide();
    ui.head();
    ui.peek();
    ui.foot();
    const step = sec.steps[si];
    step.enter(ui);
    if (changed) ui.detent(sec.detent || 'medium', !first);
    stage.layout();
    stage.resetSway();
    stage.sway = step.hero ? 0.16 : 0;
    stage.fly(step.cam, instant || first);
  }
  app.go = go;
  /** Maketin görünümü değişince (kapaklar havadayken kutu yükselir) kamera yeniden çerçeveler. */
  app.reframe = (instant = false) => {
    const s = stepNow();
    if (s) stage.fly(s.cam, instant);
  };
  // sahnedeki bir yapıya dokunuş: etkin adım karşılamıyorsa yapının adı kısa süre görünür
  D.onTap = (key) => {
    const s = stepNow();
    if (s && s.tap) s.tap(key);
    else if (key && app.viewMode !== 'katman') caption(app, key, STRUCT[key].ad, 2);
  };

  sections.push(buildDiscover(app), buildPlay(app), buildQuiz(app));

  const next = () => {
    const sec = sections[cur.ci];
    if (cur.si < sec.steps.length - 1) go(cur.ci, cur.si + 1);
    else if (cur.ci < sections.length - 1) go(cur.ci + 1, 0);
  };
  const prev = () => {
    if (cur.si > 0) go(cur.ci, cur.si - 1);
  };

  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (e.metaKey || e.ctrlKey || e.altKey || (t && t.closest && t.closest('input, textarea, [role="tablist"], [role="menu"], [role="dialog"]'))) return;
    if (cur.ci < 0 || SECTIONS[cur.ci].id !== 'ogren') return; // Uygula'da ok tuşları rafta gezinir
    // Öğren'de oklar adadaki okların işini yapar: gösterimin bölümleri arasında geçer
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    if (app.director && app.director.step) app.director.step(dir);
    else if (dir > 0) next();
    else prev();
  });
  const fromHash = () => {
    const h = location.hash.slice(1);
    return SECTIONS.findIndex((m) => m.id === (OLD_IDS[h] || h));
  };
  window.addEventListener('hashchange', () => {
    const i = fromHash();
    if (i >= 0 && i !== cur.ci) go(i, 0);
  });

  // ---------- menü: baştan başla, ses, tam ekran, paylaş, hakkında ----------
  const more = $('#more');
  more.innerHTML = K.icon('ellipsis');
  const menu = K.createMenu($('#menu'), stageEl);

  // ---------- görünüm düğmesi: açık / koyu ----------
  // Simge etkin görünümü gösterir (güneş: açık, ay: koyu). Sahne ve arayüz main.js içinde boyanır.
  const themeBtn = $('#theme');
  themeBtn.innerHTML = `<span class="th">${K.icon('sun', 'th-sun')}${K.icon('moon', 'th-moon')}</span>`;
  const syncTheme = () => {
    const dark = theme.name === 'dark';
    themeBtn.setAttribute('aria-checked', dark ? 'true' : 'false');
    themeBtn.title = dark ? UI.gorunum.acik : UI.gorunum.koyu;
    app.state.tema = theme.choice; // yeniden yüklemede seçim korunur
  };
  themeBtn.addEventListener('click', () => {
    sfx.play('click');
    menu.hide(false);
    theme.toggle();
  });
  theme.onChange(syncTheme);
  syncTheme();
  const root = document.documentElement;
  const canFull = !!(root.requestFullscreen && document.fullscreenEnabled);
  const embedded = (() => {
    try {
      return window.top !== window.self;
    } catch {
      return true;
    }
  })();

  function restart() {
    app.state.found = {};
    sections[1].reset(true);
    go(cur.ci, 0);
    ui.toast('Baştan başlandı');
  }
  async function toggleFull() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      ui.toast('Tam ekran bu görünümde açılamıyor');
    }
  }
  async function share() {
    const url = embedded ? CANONICAL : location.href.split('#')[0];
    if (!embedded && navigator.share) {
      try {
        await navigator.share({ title: document.title, text: UI.paylasim, url });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      ui.toast('Bağlantı kopyalandı');
    } catch {
      ui.toast(url.replace(/^https?:\/\//, ''), 5000);
    }
  }
  more.addEventListener('click', () => {
    sfx.play('click');
    if (menu.isOpen()) {
      menu.hide();
      return;
    }
    const full = !!document.fullscreenElement;
    menu.show(
      more,
      [
        { label: UI.menu.bastan, glyph: 'restart', on: restart },
        {
          label: UI.menu.ses,
          glyph: sfx.muted ? 'speakerOff' : 'speaker',
          checked: !sfx.muted,
          sep: true,
          on: () => {
            sfx.muted = !sfx.muted;
            if (!sfx.muted) sfx.play('click');
          },
        },
        canFull && { label: full ? UI.menu.tamCik : UI.menu.tam, glyph: full ? 'compress' : 'expand', on: toggleFull },
        { label: UI.menu.paylas, glyph: 'share', sep: true, on: share },
        { label: UI.menu.hakkinda, glyph: 'info', on: openAbout },
      ].filter(Boolean),
    );
  });

  // ---------- Hakkında ----------
  const about = $('#about');
  const A = UI.hakkinda;
  about.innerHTML =
    '<div class="modal glass" role="dialog" aria-modal="true" aria-labelledby="ab-h">' +
    `<header><h2 id="ab-h">${UI.menu.hakkinda}</h2><button class="btn plain" type="button" id="ab-close">Bitti</button></header>` +
    '<div class="modal-body">' +
    '<img class="ab-icon" src="icons/icon-128.png" width="128" height="128" alt="">' +
    `<h1 class="title">${A.title}</h1><p class="lead">${A.lead}</p>` +
    `<h3 class="gh">Öğretim programı</h3><p class="fn top">${A.program}</p>` +
    `<div class="group text">${A.items.map(([k, v]) => `<div class="row"><span class="k"><b>${k}</b> ${v}</span></div>`).join('')}</div>` +
    `<p class="fn">Anahtar kavramlar: ${A.kavramlar}</p>` +
    '<div class="ab-logos"><span class="plate"><img src="images/synlet-logo.png" width="1590" height="1276" alt="Synlet Eğitim Teknolojileri"></span></div>' +
    '</div></div>';
  function closeAbout() {
    if (about.hidden) return;
    about.classList.remove('open');
    about.hidden = true;
    more.focus({ preventScroll: true });
  }
  function openAbout() {
    about.hidden = false;
    requestAnimationFrame(() => about.classList.add('open'));
    $('#ab-close').focus({ preventScroll: true });
  }
  $('#ab-close').addEventListener('click', () => {
    sfx.play('click');
    closeAbout();
  });
  about.addEventListener('pointerdown', (e) => {
    if (e.target === about) closeAbout();
  });
  about.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAbout();
    // odak sayfanın içinde kalır
    if (e.key === 'Tab') {
      e.preventDefault();
      $('#ab-close').focus();
    }
  });

  $('#reload').addEventListener('click', () => location.reload());

  // her karede: etkin adım, maket ve ortam
  stage.updaters.push((dt, t) => {
    const s = stepNow();
    if (s && s.update) s.update(dt, t);
    D.update(dt);
    env.update(dt, t);
  });

  app.start = (instant = true) => {
    const byHash = fromHash();
    go(byHash >= 0 ? byHash : app.state.sec, byHash >= 0 ? 0 : app.state.step || 0, instant);
  };
  app.current = () => ({ ...cur, id: SECTIONS[cur.ci].id });
  app.next = next;
  app.prev = prev;
  return app;
}
