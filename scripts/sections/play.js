// Uygula: oyunun kendisi. Öğrenci raftaki yapıları hücreye sürükleyerek (ya da seçip hücreye dokunarak)
// sırayla bir bakteri, bir hayvan ve bir bitki hücresini kurar: 29 yapı. Rafta hücreye ait olmayan
// üç yapı da durur. Panelin özet satırında hücre, adımlayıcı ve raf vardır; ayrıntılar (görünüm,
// katman sırası, görevler, yapılar ve hücreler tablosu) panel büyütülünce görünür.
import * as tw from '../core/tween.js';
import { sfx, haptic } from '../core/audio.js';
import { PLAY, RULES, RULE_KEYS, TABLE, VIEWS } from '../data/content.js';
import { CELLS, CELL_KEYS, STARTS, STRUCT, TIP_AD, TOTAL, layersOf, membranousCount, tipOf } from '../data/cells.js';
import * as K from '../ui/kit.js';
import { buildTable, camOf, caption, dizHtml, setView, sync } from './common.js';

export function buildPlay(app) {
  const { D, H } = app;
  const st = { sel: null, hint: null, busy: false, finished: false, streak: 0, idle: 0 };
  let ui = null;
  let active = false;
  const hist = () => app.state.hist;
  const ci = () => app.state.cell;
  const cellId = () => CELL_KEYS[ci()];
  const cellDone = () => hist().length >= STARTS[ci() + 1];
  const allDone = () => hist().length >= TOTAL;
  const usable = () => active && !st.busy;

  // ---------- özet satırı: hücre simgesi, ad ve durum, adımlayıcı; altında raf ----------
  const tile = K.h('div', 'el-tile');
  const name = K.h('b', 'pk-name');
  const status = K.h('span', 'pk-status'); // son geri bildirim: sayfa küçükken görünür
  const where = K.h('span', 'pk-place'); // yapı sayısı ve tür: sayfa açıkken görünür
  const txt = K.h('div', 'pk-txt');
  txt.append(name, status, where);
  const step = K.stepper({ onMinus: () => undo(), onPlus: () => autoStep(), minusLabel: 'Son yapıyı geri al', plusLabel: 'Sıradaki yapıyı yerleştir' });
  const peekRow = K.h('div', 'pk-row');
  peekRow.append(tile, txt, step.el);
  const raf = K.h('div', 'raf');
  raf.setAttribute('role', 'toolbar');
  raf.setAttribute('aria-label', 'Yapılar rafı');
  const nextBtn = K.button({ label: '', kind: 'prominent', id: 'c-sonraki', on: () => nextCell() });
  nextBtn.hidden = true;
  const peek = K.h('div', 'pk-play');
  peek.append(peekRow, raf, nextBtn);

  // ---------- ayrıntılar ----------
  const note = K.callout();
  note.el.removeAttribute('aria-live'); // oyunda geri bildirim tek bir canlı bölgeden okunur (ui.announce)
  const rKat = K.row('Katmanlar (dıştan içe)');
  rKat.el.classList.add('long');
  const rTur = K.row('Tür');
  const rZar = K.row('Zarla çevrili organel');
  const gorevBox = K.h('div', 'group');
  const gorevNote = K.footnote('Yerleşen her yapının görevi burada yazar.');
  const karne = K.h('div', 'karne');
  karne.hidden = true;
  const toQuiz = K.button({ label: 'Teste geç', kind: 'prominent', id: 'c-teste', on: () => app.go('test') });
  const viewSeg = K.segmented(VIEWS, { value: 'kesit', label: 'Görünüm', cls: 'inline', on: (v) => setViewMode(v) });
  const table = buildTable({
    onCell: (i) => jump(i),
    onRow: (key) => {
      if (st.busy || !D.has(key)) return;
      glow(key);
    },
  });

  function setViewMode(v, instant = false) {
    setView(app, v, instant);
    viewSeg.set(v);
  }

  // ---------- raf ----------
  let chips = {};
  function buildRaf() {
    raf.replaceChildren();
    chips = {};
    for (const key of CELLS[cellId()].raf) {
      const b = K.h('button', 'chip', `<img src="${D.thumbs[key] || ''}" alt="" draggable="false"><span>${STRUCT[key].kisa}</span><i aria-hidden="true">${K.icon('check')}</i>`);
      b.type = 'button';
      b.dataset.k = key;
      b.tabIndex = -1;
      chips[key] = b;
      raf.appendChild(b);
    }
    raf.scrollLeft = 0;
  }
  function drawRaf() {
    let tab = null;
    for (const key in chips) {
      const b = chips[key];
      const done = D.has(key);
      b.classList.toggle('done', done);
      b.classList.toggle('sel', st.sel === key);
      b.classList.toggle('hint', st.hint === key && !done);
      b.disabled = done;
      b.setAttribute('aria-pressed', st.sel === key ? 'true' : 'false');
      b.setAttribute('aria-label', done ? `${STRUCT[key].ad}: yerinde` : STRUCT[key].ad);
      b.tabIndex = -1;
      if (!done && (!tab || st.sel === key)) tab = b;
    }
    if (tab) tab.tabIndex = 0;
  }
  /** Raftaki yapının sahnedeki karşılığı: yapı buradan yola çıkar ve kural dışıysa buraya döner. */
  function chipWorld(key) {
    const b = chips[key];
    if (!b || raf.hidden || !b.offsetWidth) return D.point(1.25, 1.05, 0.7);
    const r = b.getBoundingClientRect();
    return D.worldAt(r.left + r.width / 2, r.top + r.height * 0.4);
  }

  // ---------- göstergeler ----------
  function readouts() {
    const id = cellId();
    const c = CELLS[id];
    const list = D.config().yapilar;
    const n = list.length;
    const on = {};
    for (const k of c.katmanlar) on[k] = list.includes(k);
    tile.innerHTML = K.cellGlyph(id, on);
    name.textContent = c.ad;
    const tip = tipOf(list);
    where.textContent = n ? `${n} / ${c.yapilar.length} yapı${tip ? ` · ${TIP_AD[tip]}` : ''}` : PLAY.bos;
    rKat.v.textContent = layersOf(id, list).map((k) => STRUCT[k].kisa).join(' › ') || '–';
    rTur.v.textContent = tip ? TIP_AD[tip] : '–';
    rZar.v.textContent = n ? String(membranousCount(list)) : '–';
    gorevBox.replaceChildren(...list.map((k) => K.row(STRUCT[k].ad, STRUCT[k].gorev).el));
    gorevBox.hidden = !n;
    gorevNote.hidden = !!n;
    const done = cellDone();
    step.minus.disabled = st.busy || (!hist().length && ci() === 0);
    step.plus.disabled = st.busy || done;
    raf.hidden = done;
    nextBtn.hidden = !done || allDone();
    if (!nextBtn.hidden) nextBtn.querySelector('span').textContent = PLAY.sonraki(CELL_KEYS[ci() + 1]);
    drawRaf();
    table.update(D, PLAY.tablo);
  }
  function refresh(blink = []) {
    sync(app, { blink });
    readouts();
  }
  /** Geri bildirim: özet satırı, ayrıntı kutusu ve (kural ihlalinde) durum adasının altındaki uyarı. */
  function say(m, hold = 0) {
    if (!m) return;
    note.set(m);
    status.innerHTML = m.kind === 'ok' ? m.text : m.title;
    status.dataset.kind = m.kind;
    H.alert(m.kind === 'no' ? m : null, hold);
    if (ui) ui.announce(`${m.title}. ${m.text}`.replace(/<[^>]+>/g, ''));
  }

  /** Geçerli hücreyi kayıtlı hamlelerle anında kurar (geri alma, bölüme dönüş, sayfa yenileme). */
  function loadCell() {
    tw.clearScope('info');
    D.setCell(cellId());
    D.clear();
    D.highlight(null);
    for (const key of hist().slice(STARTS[ci()], STARTS[ci() + 1])) D.put(key, null, 0);
    buildRaf();
    setViewMode('kesit', true);
    refresh();
  }

  function setHint(key) {
    st.hint = key;
    drawRaf();
    const b = key && chips[key];
    if (b && b.scrollIntoView && raf.scrollWidth > raf.clientWidth + 2) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: tw.isQuick() ? 'auto' : 'smooth' });
  }
  function choose(key, quiet = false) {
    st.idle = 0;
    st.sel = key;
    drawRaf();
    if (key && !quiet) {
      sfx.play('sec');
      say(PLAY.secildi(key));
    }
  }

  // Dar ekranda oyun alanını büyütmek için sayfa ilk hamlede kendiliğinden küçülür.
  function makeRoom() {
    if (ui && !ui.isSide() && ui.getDetent() !== 'compact') ui.detent('compact');
  }

  function showHint() {
    const mv = D.nextMove();
    if (!mv) return;
    setHint(mv.key);
    sfx.play('ipucu');
    say(PLAY.ipucu);
  }

  /** Sahnedeki bir yapıyı kısa süre parlatır ve adını gösterir. */
  function glow(key) {
    tw.clearScope('info');
    D.highlight([key]);
    if (app.viewMode !== 'katman') caption(app, key, STRUCT[key].ad, 2.4);
    tw.after(2.5, () => D.highlight(null), 'info');
  }

  function showKarne(on) {
    karne.hidden = !on;
    if (ui) ui.foot(on || allDone() ? toQuiz : null); // üç hücre de kuruluysa (tablodan gelinse bile) sıradaki iş test
    if (!on) return;
    const e = app.state.errs;
    const total = RULE_KEYS.reduce((a, k) => a + e[k], 0);
    const g = K.group(
      ...RULE_KEYS.map((k) => {
        const r = K.row(RULES[k].ad, e[k] ? `${e[k]} hata` : 'Hatasız');
        r.el.classList.toggle('on', !e[k]);
        return r.el;
      }),
    );
    karne.replaceChildren(K.heading('Karne'), g, K.footnote(total ? 'Hata yaptığın fikri Öğren bölümünde yeniden izleyebilirsin.' : 'Tek bir kuralı bile çiğnemedin.'));
  }

  function finish() {
    ui && ui.celebrate();
    sfx.play('kutlama');
    st.finished = true;
    say(PLAY.bitti);
    showKarne(true);
    if (ui && !ui.isSide()) ui.detent('medium');
  }

  /** Hücrenin son yapısı da yerleşti: kapaklar kapanır; sıradaki hücreye geçilir ya da oyun biter. */
  function completeCell() {
    st.busy = false;
    setViewMode('kapali');
    D.shimmer();
    sfx.play('parilti');
    if (allDone()) {
      readouts();
      tw.after(0.9, finish, 'play');
      return;
    }
    say(PLAY.tamam(cellId()));
    readouts();
  }

  /** Yapıyı hücreye koymayı dener: doğruysa kalır, kural dışıysa açıklamayla rafa geri döner. */
  function place(key, from) {
    if (!usable()) return false;
    st.idle = 0;
    tw.clearScope('info');
    D.highlight(null);
    if (cellDone()) {
      say(allDone() ? PLAY.bitti : PLAY.tamam(cellId()));
      return false;
    }
    if (app.viewMode !== 'kesit') setViewMode('kesit');
    const res = D.check(key);
    choose(null, true);
    if (res.full) {
      D.bounce(key);
      sfx.play('dolu');
      say(PLAY.zaten, 2.6);
      return false;
    }
    if (res.ok) {
      D.put(key, from, 0.5);
      tw.after(0.36, () => D.burst(key, true), 'play');
      hist().push(key);
      st.streak = 0;
      st.hint = null;
      sfx.play('yapi', D.count() - 1, STRUCT[key].tur !== 'ic');
      haptic(8);
      say(PLAY.dogru(key, cellId()));
      if (cellDone()) {
        st.busy = true;
        tw.after(1.2, completeCell, 'play');
      }
      refresh(RULE_KEYS);
      app.save();
      return true;
    }
    // kural ihlali: ada ve göstergeler son geçerli hücreyi göstermeyi sürdürür
    st.busy = true;
    const valid = dizHtml(D);
    const rec = D.tryWrong(key, from, res, 0.5);
    tw.after(0.36, () => D.burst(key, false), 'play');
    const lights = {};
    res.viol.forEach((k) => {
      lights[k] = 'bad';
      app.state.errs[k]++;
    });
    H.lights(lights, res.viol);
    H.setDiz(valid, true);
    D.setAlert(true);
    sfx.play('yanlis');
    haptic([16, 60, 16]);
    say(PLAY.aykiri(res, key, cellId()));
    readouts();
    if (chips[key]) chips[key].classList.add('away');
    st.streak++;
    tw.after(2.8, () => {
      sfx.play('geri');
      D.returnWrong(rec, chipWorld(key), 0.4);
      tw.after(0.42, () => {
        if (chips[key]) chips[key].classList.remove('away');
        st.busy = false;
        H.alert(null);
        refresh();
        if (st.streak >= 2) showHint();
      }, 'play');
    }, 'play');
    app.save();
    return false;
  }

  function undo() {
    if (st.busy) return;
    const h = hist();
    let back = false;
    if (h.length > STARTS[ci()]) h.pop();
    else if (ci() > 0) {
      app.state.cell--; // boş hücreden bir önceki (tamamlanmış) hücreye dönülür
      back = true;
    } else return;
    tw.clearScope('play');
    Object.assign(st, { finished: false, streak: 0, hint: null, sel: null });
    loadCell();
    sfx.play('gerial');
    say(back ? PLAY.git(cellId()) : PLAY.geri(D.count(), cellId()));
    showKarne(false);
    app.save();
  }

  /** Sıradaki hücreye geçer (hücre boş gelir). */
  function nextCell() {
    if (st.busy || !cellDone() || allDone()) return;
    app.state.cell++;
    Object.assign(st, { streak: 0, hint: null, sel: null });
    loadCell();
    sfx.play('gecis');
    say(PLAY.yeni(cellId()));
    app.save();
  }

  /** Maketi doğrudan i sıralı hücreye, kurulmuş olarak getirir (tablodan). */
  function jump(i) {
    if (st.busy) return;
    tw.clearScope('play');
    app.state.cell = i;
    app.state.hist = CELL_KEYS.slice(0, i + 1).flatMap((id) => CELLS[id].yapilar);
    Object.assign(st, { finished: false, streak: 0, hint: null, sel: null });
    loadCell();
    sfx.play('gecis');
    D.shimmer();
    say(PLAY.git(cellId()));
    showKarne(false);
    app.save();
  }

  function reset(quiet = false) {
    tw.clearScope('play');
    app.state.hist = [];
    app.state.cell = 0;
    app.state.errs = Object.fromEntries(RULE_KEYS.map((k) => [k, 0]));
    Object.assign(st, { busy: false, finished: false, streak: 0, hint: null, sel: null, idle: 0 });
    H.alert(null);
    if (active) {
      loadCell();
      showKarne(false);
      if (!quiet) say(PLAY.basla);
    }
    app.save();
  }

  /** Sıradaki yapıyı kurala göre yerleştirir (adımlayıcının + düğmesi). */
  function autoStep() {
    if (st.busy || cellDone()) return;
    const mv = D.nextMove();
    if (mv) place(mv.key, chipWorld(mv.key));
  }

  // ---------- raf: seçme, sürükleme, klavye (raf bir kez kurulur; yalnızca bu bölüm açıkken etkindir) ----------
  let drag = null;
  let dragEnd = 0;
  raf.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b || b.disabled || !usable() || performance.now() - dragEnd < 350) return;
    const key = b.dataset.k;
    // seçili yapıya ikinci kez basılınca (klavyede ikinci Enter) yapı yerleştirilir
    if (st.sel === key) place(key, chipWorld(key));
    else choose(key);
  });
  raf.addEventListener('keydown', (e) => {
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    const list = Object.values(chips).filter((b) => !b.disabled);
    if (!list.length) return;
    let i = list.indexOf(document.activeElement);
    if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = list.length - 1;
    else if (keys[e.key]) i = (i + keys[e.key] + list.length) % list.length;
    else return;
    e.preventDefault();
    e.stopPropagation();
    for (const b of list) b.tabIndex = -1;
    list[i].tabIndex = 0;
    list[i].focus();
  });
  raf.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    const b = e.target.closest('.chip');
    if (!b || b.disabled || !usable()) return;
    drag = { key: b.dataset.k, chip: b, id: e.pointerId, x: e.clientX, y: e.clientY, type: e.pointerType, moved: false, ghost: null, over: false };
  });
  const moveGhost = (d, x, y) => {
    d.ghost.style.transform = `translate(${x}px, ${y}px) translate(-50%, -64%) scale(${d.over ? 1.2 : 1})`;
  };
  window.addEventListener('pointermove', (e) => {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 8) return;
      // dokunmatik ekranda raf yatay kayar; yapı ancak sahneye doğru çekilince taşınır
      if (d.type !== 'mouse' && raf.scrollWidth > raf.clientWidth + 2 && Math.abs(dx) > Math.abs(dy)) {
        drag = null;
        return;
      }
      d.moved = true;
      choose(d.key, true);
      sfx.play('al');
      makeRoom();
      d.ghost = K.h('img', 'chip-ghost');
      d.ghost.alt = '';
      d.ghost.src = D.thumbs[d.key] || '';
      document.body.appendChild(d.ghost);
      d.chip.classList.add('away');
    }
    const t = D.screenTarget();
    const over = Math.hypot(e.clientX - t.x, (e.clientY - t.y) * 1.25) < t.r * 1.05;
    if (over !== d.over) {
      d.over = over;
      D.hover(over);
      if (over) sfx.play('ustunde');
    }
    moveGhost(d, e.clientX, e.clientY);
  });
  function endDrag(e, cancelled) {
    const d = drag;
    if (!d || (e && e.pointerId !== d.id)) return;
    drag = null;
    if (!d.moved) return; // sıradan dokunuş: seçimi click olayı yapar
    dragEnd = performance.now();
    D.hover(false);
    d.chip.classList.remove('away');
    const g = d.ghost;
    if (d.over && !cancelled && usable() && e) {
      g.remove();
      sfx.play('birak');
      place(d.key, D.worldAt(e.clientX, e.clientY));
      return;
    }
    // hücrenin dışına bırakıldı: yapı rafa geri döner
    sfx.play('geri');
    choose(null, true);
    const r = d.chip.getBoundingClientRect();
    g.classList.add('back');
    g.style.transform = `translate(${r.left + r.width / 2}px, ${r.top + r.height * 0.4}px) translate(-50%, -50%) scale(.6)`;
    setTimeout(() => g.remove(), 300);
  }
  window.addEventListener('pointerup', (e) => endDrag(e, false));
  window.addEventListener('pointercancel', (e) => endDrag(e, true));

  if (window.__TEST__) {
    app._place = (key) => place(key, null);
    app._jump = jump;
    app._next = nextCell;
    app._undo = undo;
    app._auto = autoStep;
  }

  return {
    reset,
    detent: 'compact',
    steps: [
      {
        title: 'Uygula',
        cam: camOf([0.2, 0.62, 1]),
        enter(u) {
          ui = u;
          active = true;
          for (const k of RULE_KEYS) H.lock(k, false);
          // adadaki hücre menüsü maketi seçilen hücreye, kurulmuş olarak getirir (tablodaki gibi)
          H.nav({ pick: (id) => jump(CELL_KEYS.indexOf(id)), cur: () => D.cellId() });
          ui.head();
          ui.peek(peek);
          ui.body(
            note.el,
            karne,
            K.heading('Görünüm'),
            viewSeg.el,
            K.heading('Hücre'),
            K.group(rKat.el, rTur.el, rZar.el),
            K.heading('Görevler'),
            gorevBox,
            gorevNote,
            K.heading(TABLE.baslik),
            table.el,
            table.cap,
            K.footnote(PLAY.klavye, 'kbd'),
          );
          loadCell();
          showKarne(st.finished);
          say(hist().length ? (allDone() ? PLAY.bitti : cellDone() ? PLAY.tamam(cellId()) : PLAY.surdur) : PLAY.basla);
          requestAnimationFrame(() => viewSeg.place());
        },
        exit() {
          active = false;
          tw.clearScope('play');
          tw.clearScope('info');
          if (drag && drag.ghost) drag.ghost.remove();
          drag = null;
          for (const key in chips) chips[key].classList.remove('away');
          Object.assign(st, { busy: false, sel: null, hint: null });
          H.alert(null);
          D.hover(false);
          D.highlight(null);
          ui = null;
        },
        /** Sahneye dokunuş: seçili yapı varsa hücreye yerleştirilir, yoksa dokunulan yapının görevi yazar. */
        tap(key) {
          if (!usable()) return;
          if (st.sel) {
            makeRoom();
            place(st.sel, chipWorld(st.sel));
          } else if (key) {
            say(PLAY.bilgi(key));
            glow(key);
          }
        },
        update(dt) {
          // oyunun başında bir süre hamle gelmezse rafta ilk yapı işaretlenir
          if (!st.busy && D.count() === 0 && !st.hint && !st.sel && !cellDone()) {
            st.idle += dt;
            if (st.idle > 9) {
              st.idle = 0;
              const mv = D.nextMove();
              if (mv) setHint(mv.key);
            }
          }
        },
      },
    ],
  };
}
