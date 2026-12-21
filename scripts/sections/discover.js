// Öğren: öğrenci gösterimi izler, örüntüyü bulur ve genellemeye (fikrin adına) ulaşır.
// Maarif Modeli'ndeki tümevarımsal akış: gözlem -> örüntü -> genelleme -> kavram.
// İlk adım açılış ekranıdır; arkada üç hücre kendiliğinden, yapı yapı kurulur.
import { sfx } from '../core/audio.js';
import { CELLS, CELL_KEYS, STRUCT } from '../data/cells.js';
import { DISCOVER, HERO, RULE_KEYS, UI } from '../data/content.js';
import * as K from '../ui/kit.js';
import { buildTable, camOf, createDemo, sync } from './common.js';

const KEYS = ['katman', 'ortak', 'tur', 'gorev', 'birlikte', 'ozet'];
/** Tahmin adımları: yanlış yanıtta da veri hemen gösterilir. */
const GUESS = ['gorev', 'birlikte'];

export function buildDiscover(app) {
  const { D, H } = app;
  const demo = createDemo(app, { sound: true });
  const quiet = createDemo(app);
  const cam = camOf([0.24, 0.6, 1]);
  const total = KEYS.length + 1;
  const lockBadges = (all = false) => {
    for (const k of RULE_KEYS) H.lock(k, !all && !app.state.found[k]);
  };
  /** Hücrenin yapıları birer birer parlar ve adları görünür. */
  const roll = (d, id, per = 0.85) => {
    d.cell(id, { n: 99 });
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
          d.cell(id, { n: 99, view: 'kapali' });
          d.wait(1.0);
          d.view('katman', 0.1);
          d.wait(hold);
          d.view('kapali', 0.1);
          d.wait(1.3);
        }
      },
      wrong(d) {
        d.cell('hayvan', { n: 0 });
        d.wrong('sito', 'Zar olmadan sitoplazma dağılıyor', 2.6);
        d.fill(2, 0.8);
        d.wait(1.6);
      },
      after(d) {
        d.cell('bakteri', { n: 0 });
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
          d.cell(id, { n: 99 });
          d.hi(['zar', 'sito', 'ribozom'], 0.7);
          d.wait(2.2);
        }
      },
      after(d) {
        for (const id of CELL_KEYS) {
          const dna = id === 'bakteri' ? 'nukleoit' : 'cekirdek';
          d.cell(id, { n: 99 });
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
        d.cell('bakteri', { n: 99 });
        d.hi(['nukleoit'], 0.9);
        d.note('nukleoit', 'DNA: sitoplazmada', 2.4);
        d.wait(2.8);
        for (const [id, org] of [['hayvan', 'mito'], ['bitki', 'kloroplast']]) {
          d.cell(id, { n: 99 });
          d.hi(['cekirdek'], 0.9);
          d.note('cekirdek', 'DNA: çekirdeğin içinde', 2.2);
          d.wait(2.5);
          d.hi(CELLS[id].yapilar.filter((k) => STRUCT[k].zarli && k !== 'cekirdek'), 0.1);
          d.note(org, 'Zarla çevrili organeller', 2.2);
          d.wait(2.6);
        }
      },
      wrong(d) {
        d.cell('bakteri', { n: 99 });
        d.hi(['zar', 'ribozom', 'nukleoit'], 0.7);
        d.note('nukleoit', 'Zar, ribozom ve DNA bakteride de var', 2.8);
        d.wait(3.2);
      },
      after(d) {
        d.cell('bakteri', { n: 4 });
        d.wrong('cekirdek', 'Prokaryot hücrede çekirdek olmaz', 2.6);
        d.fill(1, 0.5);
        d.note('nukleoit', 'Prokaryot: DNA sitoplazmada', 2.2);
        d.wait(2.4);
        d.wrong('mito', 'Zarla çevrili organel de olmaz', 2.6);
        d.fill(4, 0.6);
        d.wait(1.6);
        d.cell('hayvan', { n: 99 });
        d.hi(['cekirdek'], 0.8);
        d.note('cekirdek', 'Ökaryot: DNA çekirdekte', 2.4);
        d.wait(2.8);
      },
    },
    gorev: {
      ask(d) {
        d.cell('hayvan', { n: 99 });
        d.hi(['mito'], 0.8);
        d.note('mito', 'Mitokondri: besinden enerji', 2.4);
        d.wait(2.8);
        d.cell('bitki', { n: 3 });
        d.fill(5, 0.7);
        d.hi(['mito'], 0.6);
        d.note('mito', 'Mitokondri: besinden enerji', 2.4);
        d.wait(3.2);
      },
      after(d) {
        d.cell('hayvan', { n: 99 });
        d.wrong('kloroplast', 'Besin üretmeyen hücrede kloroplast olmaz', 2.8);
        d.cell('bitki', { n: 8 });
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
        d.cell('hayvan', { n: 99 });
        d.hi(['ribozom'], 0.8);
        d.note('ribozom', 'Ribozom: protein üretir', 2.2);
        d.wait(2.6);
        d.hi(['er', 'golgi', 'zar'], 0.1);
        d.wait(2.4);
        d.hi(null, 0.1);
        d.wait(0.9);
      },
      after(d) {
        d.cell('hayvan', { n: 99 });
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
          d.cell(id, { n: 99, view: 'kapali', delay: 0.4 });
          d.wait(1.4);
          d.view('kesit', 0.1);
          d.wait(3.2);
        }
      },
    },
  };

  const head = (ui, i) => ui.head({ caption: 'Öğren', accessory: K.dots(total, i), onBack: i > 0 ? () => app.prev() : null });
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
      quiet.loop((d) => {
        for (const id of CELL_KEYS) {
          d.cell(id, { n: 0, delay: 0.5 });
          d.fill(CELLS[id].yapilar.length, 0.55, { blink: false });
          d.wait(1.5);
          d.view('kapali', 0.1);
          d.wait(2.6);
        }
      });
    },
    exit() {
      quiet.stop();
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
        if (app.state.found[key]) {
          showAnswered(c.ok);
          demo.loop(sc.after || sc.ask);
        } else {
          demo.loop(sc.ask);
        }
      },
      exit() {
        demo.stop();
        D.highlight(null);
        ui = null;
      },
      update(dt) {
        demo.update(dt);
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
      demo.loop(SCRIPTS.ozet.ask);
    },
    exit() {
      demo.stop();
      D.highlight(null);
    },
    update(dt) {
      demo.update(dt);
    },
  };

  return {
    detent: 'medium',
    steps: [hero, ...KEYS.slice(0, -1).map((k, i) => step(k, i + 1)), ozet],
  };
}

