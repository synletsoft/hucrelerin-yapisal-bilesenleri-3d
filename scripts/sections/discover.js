// Öğren: öğrenci gösterimi izler, örüntüyü bulur ve genellemeye (fikrin adına) ulaşır.
// Maarif Modeli'ndeki tümevarımsal akış: gözlem -> örüntü -> genelleme -> kavram.
// İlk adım açılış ekranıdır; arkada üç hücre kendiliğinden, yapı yapı kurulur.
import { sfx } from '../core/audio.js';
import { CELLS, CELL_KEYS, STRUCT, TIP_AD } from '../data/cells.js';
import { DISCOVER, HERO, RULE_KEYS, UI } from '../data/content.js';
import * as K from '../ui/kit.js';
import * as tw from '../core/tween.js';
import { buildTable, camOf, caption, clearCaptions, createDemo, setView, sync } from './common.js';

const KEYS = ['katman', 'ortak', 'tur', 'gorev', 'birlikte', 'ozet'];
/** Tahmin adımları: yanlış yanıtta da veri hemen gösterilir. */
const GUESS = ['gorev', 'birlikte'];

export function buildDiscover(app) {
  const { D, H } = app;
  const demo = createDemo(app, { sound: true, pace: 1.5 });
  const quiet = createDemo(app, { pace: 1.35 });
  const director = createDirector(app);
  const cam = camOf([0.24, 0.6, 1]);
  const total = KEYS.length + 1;
  const lockBadges = (all = false) => {
    for (const k of RULE_KEYS) H.lock(k, !all && !app.state.found[k]);
  };
  /** Hücrenin yapıları birer birer parlar ve adları görünür. */
  const roll = (d, id, per = 0.85) => {
    d.cell(id, { n: 99, label: 'Yapılar tek tek' });
    d.wait(0.5);
    for (const key of CELLS[id].yapilar) {
      d.hi([key], per);
      d.note(key, STRUCT[key].ad, per - 0.08);
    }
    d.hi(null, per);
  };

  // Her adımın gösterimleri: ask = soru sorulurken, wrong = yanlış yanıtta bir kez, after = doğru yanıttan sonra.
  const SCRIPTS = {
    katman: {
      ask(d) {
        for (const [id, hold] of [['bakteri', 4.4], ['bitki', 3.8], ['hayvan', 3.2]]) {
          d.cell(id, { n: 99, view: 'kapali', label: 'Kapaklar dıştan içe kalkıyor' });
          d.wait(1.0);
          d.view('katman', 0.1);
          d.wait(hold);
          d.view('kapali', 0.1);
          d.wait(1.3);
        }
      },
      wrong(d) {
        d.cell('hayvan', { n: 0, label: 'Zarsız sitoplazma' });
        d.wrong('sito', 'Zar olmadan sitoplazma dağılıyor', 2.6);
        d.fill(2, 0.8);
        d.wait(1.6);
      },
      after(d) {
        d.cell('bakteri', { n: 0, label: 'Katmanlar içten dışa' });
        d.fill(4, 0.95);
        d.wait(1.4);
        d.view('katman', 0.1);
        d.wait(4.2);
        d.view('kesit', 0.1);
        d.wait(1.4);
      },
    },
    ortak: {
      ask(d) {
        for (const id of CELL_KEYS) roll(d, id);
      },
      wrong(d) {
        for (const id of CELL_KEYS) {
          d.cell(id, { n: 99, label: 'Ortak yapılar' });
          d.hi(['zar', 'sito', 'ribozom'], 0.7);
          d.wait(2.2);
        }
      },
      after(d) {
        for (const id of CELL_KEYS) {
          const dna = id === 'bakteri' ? 'nukleoit' : 'cekirdek';
          d.cell(id, { n: 99, label: 'Ortak yapılar ve DNA' });
          d.hi(['zar', 'sito', 'ribozom'], 0.7);
          d.wait(1.8);
          d.hi([dna], 0.2);
          d.note(dna, id === 'bakteri' ? 'DNA' : 'DNA çekirdeğin içinde', 2.0);
          d.wait(2.2);
        }
      },
    },
    tur: {
      ask(d) {
        d.cell('bakteri', { n: 99, label: 'DNA sitoplazmada' });
        d.hi(['nukleoit'], 0.9);
        d.note('nukleoit', 'DNA: sitoplazmada', 2.4);
        d.wait(2.8);
        for (const [id, org] of [['hayvan', 'mito'], ['bitki', 'kloroplast']]) {
          d.cell(id, { n: 99, label: 'DNA çekirdekte, zarlı organeller' });
          d.hi(['cekirdek'], 0.9);
          d.note('cekirdek', 'DNA: çekirdeğin içinde', 2.2);
          d.wait(2.5);
          d.hi(CELLS[id].yapilar.filter((k) => STRUCT[k].zarli && k !== 'cekirdek'), 0.1);
          d.note(org, 'Zarla çevrili organeller', 2.2);
          d.wait(2.6);
        }
      },
      wrong(d) {
        d.cell('bakteri', { n: 99, label: 'Bakteride de olanlar' });
        d.hi(['zar', 'ribozom', 'nukleoit'], 0.7);
        d.note('nukleoit', 'Zar, ribozom ve DNA bakteride de var', 2.8);
        d.wait(3.2);
      },
      after(d) {
        d.cell('bakteri', { n: 4, label: 'Prokaryot: çekirdek yok' });
        d.wrong('cekirdek', 'Prokaryot hücrede çekirdek olmaz', 2.6);
        d.fill(1, 0.5);
        d.note('nukleoit', 'Prokaryot: DNA sitoplazmada', 2.2);
        d.wait(2.4);
        d.wrong('mito', 'Zarla çevrili organel de olmaz', 2.6);
        d.fill(4, 0.6);
        d.wait(1.6);
        d.cell('hayvan', { n: 99, label: 'Ökaryot: çekirdek var' });
        d.hi(['cekirdek'], 0.8);
        d.note('cekirdek', 'Ökaryot: DNA çekirdekte', 2.4);
        d.wait(2.8);
      },
    },
    gorev: {
      ask(d) {
        d.cell('hayvan', { n: 99, label: 'Mitokondri: enerji' });
        d.hi(['mito'], 0.8);
        d.note('mito', 'Mitokondri: besinden enerji', 2.4);
        d.wait(2.8);
        d.cell('bitki', { n: 3, label: 'Bitki hücresi kuruluyor' });
        d.fill(5, 0.7);
        d.hi(['mito'], 0.6);
        d.note('mito', 'Mitokondri: besinden enerji', 2.4);
        d.wait(3.2);
      },
      after(d) {
        d.cell('hayvan', { n: 99, label: 'Hayvanda kloroplast olmaz' });
        d.wrong('kloroplast', 'Besin üretmeyen hücrede kloroplast olmaz', 2.8);
        d.cell('bitki', { n: 8, label: 'Kloroplast ve koful' });
        d.fill(1, 0.9);
        d.note('kloroplast', 'Kloroplast: ışıkla besin üretir', 2.4);
        d.wait(2.8);
        d.fill(1, 0.5);
        d.note('koful', 'Koful: depo', 2.0);
        d.wait(2.8);
      },
    },
    birlikte: {
      ask(d) {
        d.cell('hayvan', { n: 99, label: 'Ribozom, ER, Golgi, zar' });
        d.hi(['ribozom'], 0.8);
        d.note('ribozom', 'Ribozom: protein üretir', 2.2);
        d.wait(2.6);
        d.hi(['er', 'golgi', 'zar'], 0.1);
        d.wait(2.4);
        d.hi(null, 0.1);
        d.wait(0.9);
      },
      after(d) {
        d.cell('hayvan', { n: 99, label: 'Proteinin yolu' });
        d.travel();
        d.hi(['mito'], 0.3);
        d.note('mito', 'Enerji mitokondriden', 2.2);
        d.wait(2.6);
        d.hi(null, 0.1);
        d.wait(0.6);
      },
    },
    ozet: {
      ask(d) {
        for (const id of CELL_KEYS) {
          d.cell(id, { n: 99, view: 'kapali', delay: 0.4, label: 'Kapalı ve kesit görünüm' });
          d.wait(1.4);
          d.view('kesit', 0.1);
          d.wait(3.2);
        }
      },
    },
  };

  const head = (ui, i) => {
    ui.head({ caption: 'Öğren', accessory: K.dots(total, i), onBack: i > 0 ? () => app.prev() : null });
    // ada: adımlar arasında oklar, hücre menüsü
    H.nav(director.navOptions());
  };
  const title = (text, hero = false) => K.h('h1', hero ? 'title hero' : 'title', text);

  // ---------- açılış ----------
  const hero = {
    title: HERO.title,
    hero: true,
    cam: camOf([0.42, 0.56, 1]),
    enter(ui) {
      lockBadges();
      D.setCell('bakteri');
      D.clear();
      D.highlight(null);
      sync(app);
      head(ui, 0);
      ui.peek(K.h('p', 'pk-title', HERO.title), { compactOnly: true });
      ui.body(title(HERO.title, true), K.h('div', 'prose', HERO.text), K.footnote(HERO.foot));
      ui.foot(K.button({ label: HERO.action, kind: 'prominent', id: 'c-basla', on: () => app.next() }));
      director.bind(quiet);
      quiet.loop((d) => {
        for (const id of CELL_KEYS) {
          d.cell(id, { n: 0, delay: 0.5, label: 'Yapı yapı kuruluyor' });
          d.fill(CELLS[id].yapilar.length, 0.55, { blink: false });
          d.wait(1.5);
          d.view('kapali', 0.1);
          d.wait(2.6);
        }
      });
    },
    exit() {
      quiet.stop();
      director.unbind();
    },
    update(dt) {
      quiet.update(dt);
    },
  };

  // ---------- soru adımları ----------
  function step(key, n) {
    const c = DISCOVER[key];
    const sc = SCRIPTS[key];
    let ui = null;
    let opts = null;
    let note = null;
    let cont = null;

    function showAnswered(m) {
      opts.mark(c.a, 'ok');
      opts.lock();
      note.set({ kind: m === c.no ? 'no' : 'ok', title: m.title, text: m.text + (c.after ? `<br>${c.after}` : '') });
      cont.className = 'btn prominent';
    }

    function answer(v) {
      if (app.state.found[key]) return;
      if (v === c.a) {
        app.state.found[key] = true;
        app.save();
        showAnswered(c.ok);
        sfx.play('kilit');
        D.shimmer();
        if (RULE_KEYS.includes(key)) H.lock(key, false, true);
        demo.loop(sc.after || sc.ask);
        return;
      }
      // yanlış yanıt: seçenek işaretlenir, karşı örnek bir kez oynar, soru açık kalır
      opts.mark(v, 'no');
      sfx.play('yanlis');
      if (GUESS.includes(key)) {
        // tahmin sorularında veri hemen gösterilir
        app.state.found[key] = true;
        app.save();
        showAnswered(c.no);
        if (RULE_KEYS.includes(key)) H.lock(key, false, true);
        demo.loop(sc.after || sc.ask);
      } else {
        note.set({ kind: 'no', ...c.no });
        if (sc.wrong) {
          demo.loop((d) => {
            sc.wrong(d);
            d.at(0.01, () => demo.loop(sc.ask));
          });
        } else {
          demo.restart();
        }
      }
    }

    return {
      title: c.title,
      cam,
      enter(u) {
        ui = u;
        lockBadges();
        D.highlight(null);
        opts = K.options(c.opts, answer);
        note = K.callout();
        cont = K.button({ label: UI.devam, kind: 'tinted', id: 'c-devam', on: () => app.next() });
        head(ui, n);
        ui.peek(K.h('p', 'pk-title', c.title), { compactOnly: true });
        ui.body(title(c.title), K.h('div', 'prose', c.text), K.h('p', 'q', c.q), opts.el, note.el);
        ui.foot(cont);
        director.bind(demo);
        if (app.state.found[key]) {
          showAnswered(c.ok);
          demo.loop(sc.after || sc.ask);
        } else {
          demo.loop(sc.ask);
        }
      },
      exit() {
        demo.stop();
        director.unbind();
        D.highlight(null);
        ui = null;
      },
      update(dt) {
        demo.update(dt);
        director.tick();
      },
    };
  }

  // ---------- özet ----------
  const ozet = {
    title: DISCOVER.ozet.title,
    cam,
    enter(ui) {
      const c = DISCOVER.ozet;
      lockBadges(true);
      D.highlight(null);
      const tabs = c.card;
      const keys = [...Object.keys(tabs), 'tablo'];
      const table = buildTable();
      const box = K.h('div', 'tabbox');
      const show = (k) => {
        box.replaceChildren();
        if (k === 'tablo') {
          box.append(table.el, table.cap);
          return;
        }
        const t = tabs[k];
        if (t.lead) box.appendChild(K.h('p', 'lead', t.lead));
        const g = K.h('div', 'group text');
        for (const it of t.items) g.appendChild(K.h('div', 'row', `<span class="k">${it}</span>`));
        box.appendChild(g);
      };
      const seg = K.segmented(
        keys.map((k) => ({ v: k, label: k === 'tablo' ? 'Tablo' : tabs[k].title })),
        {
          value: keys[0],
          label: 'Özet',
          cls: 'inline',
          on: (k) => {
            seg.set(k);
            show(k);
          },
        },
      );
      show(keys[0]);
      head(ui, total - 1);
      ui.peek(K.h('p', 'pk-title', c.title), { compactOnly: true });
      ui.body(title(c.title), K.h('div', 'prose', c.text), seg.el, box);
      ui.foot(K.button({ label: UI.oyna, kind: 'prominent', id: 'c-oyna', on: () => app.go('uygula') }));
      requestAnimationFrame(() => seg.place());
      director.bind(demo);
      demo.loop(SCRIPTS.ozet.ask);
    },
    exit() {
      demo.stop();
      director.unbind();
      D.highlight(null);
    },
    update(dt) {
      demo.update(dt);
    },
  };

  // oynatılan gösterimin ilerleme çubukları her karede güncellenir
  for (const s of [hero, ozet]) {
    const u = s.update;
    s.update = (dt) => {
      u(dt);
      director.tick();
    };
  }

  return {
    detent: 'medium',
    steps: [hero, ...KEYS.slice(0, -1).map((k, i) => step(k, i + 1)), ozet],
  };
}


// ---------- yönetmen: adadaki ‹ ⏯ › kümesi ve hücre menüsü ----------
/**
 * Öğren gösterimlerini öğrencinin denetimine açar.
 * ⏯: gösterimi oynatır / durdurur. ‹ ›: gösterimin yaptığını elle yapar, yapı yapı geri ya da ileri (gösterim durur);
 * oynat'a basınca gösterim kaldığı yerden sürer. Hücre menüsü: gösterimde o hücrenin bölümüne geçer.
 */
function createDirector(app) {
  const { D, H } = app;
  let d = null;
  let stop = -1; // 1: öğrenci elle ilerledi; -1: gösterim kendi akışında

  const refresh = () => H.playing(!!d && !d.isPaused());
  /** ‹ ›: gösterim durur; › sıradaki yapıyı yerleştirir, ‹ son yerleşen yapıyı geri alır (sayaç: 6 / 9 gibi). */
  const walk = (dir) => {
    if (!d) return;
    if (!d.isPaused()) d.setPaused(true);
    tw.clearScope('demo');
    clearCaptions();
    if (app.viewMode !== 'kesit') setView(app, 'kesit');
    const list = D.config().yapilar;
    if (dir > 0) {
      const mv = D.nextMove();
      if (!mv) return;
      D.put(mv.key, D.point(1.25, 1.05, 0.7), 0.7);
      tw.after(0.5, () => D.burst(mv.key, true), 'demo');
      sfx.play('yapi', D.count() - 1, STRUCT[mv.key].tur !== 'ic');
      D.highlight([mv.key]);
      tw.after(0.75, () => caption(app, mv.key, STRUCT[mv.key].ad, 0), 'demo');
    } else {
      if (!list.length) return;
      D.remove(list[list.length - 1]);
      sfx.play('gerial');
      const last = D.config().yapilar.slice(-1)[0];
      D.highlight(last ? [last] : null);
      if (last) caption(app, last, STRUCT[last].ad, 0);
    }
    stop = 1;
    sync(app, { blink: dir > 0 ? RULE_KEYS : [] });
  };
  const toggle = () => {
    if (!d) return;
    sfx.play('click');
    if (!d.isPaused()) {
      d.setPaused(true);
      return;
    }
    // gösterim kaldığı yerden sürer; elle yerleştirilen yapılar yerinde kalır (gösterim sıradaki yapıdan devam eder)
    stop = -1;
    clearCaptions();
    D.highlight(null);
    d.setPaused(false);
  };
  window.addEventListener('keydown', (e) => {
    if (!d || e.key !== ' ' || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t && t.closest && t.closest('button, input, textarea, select, a, [role="menu"], [role="dialog"]')) return;
    e.preventDefault();
    toggle();
  });

  const api = {
    /** ‹ › ve klavye okları: katman gezintisi. */
    step: walk,
    toggle,
    bind(demo) {
      d = demo;
      stop = -1;
      d.onChange = refresh;
      d.setPaused(false);
      refresh();
    },
    unbind() {
      if (d) d.onChange = null;
      d = null;
    },
    navOptions: () => ({
      prev: () => walk(-1),
      next: () => walk(1),
      play: toggle,
      playing: () => !!d && !d.isPaused(),
      canPrev: true,
      canNext: true,
      labels: ['Son yapıyı geri al', 'Sıradaki yapıyı yerleştir'],
      pick: (id) => api.pick(id),
      cur: () => D.cellId(),
    }),
    /** Hücre seçimi: gösterimde o hücrenin bölümü varsa oraya geçer; yoksa hücreyi kurulmuş gösterir. Durmuşsa durgun kalır. */
    pick(id) {
      if (!d) return;
      stop = -1;
      if (d.seekCell(id)) return;
      d.setPaused(true);
      D.setCell(id);
      D.fillTo(99);
      D.highlight(null);
      setView(app, 'kesit', true);
      sync(app);
    },
    tick() {},
    hide() {
      api.unbind();
    },
  };
  app.director = api;
  return api;
}
