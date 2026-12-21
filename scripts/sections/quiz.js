// Test: sorular karıştırılır; her soruda maket ilgili hücreyi (ya da bilerek hatalı kurulmuş maketi) gösterir,
// yanıttan sonra doğrusu canlandırılır. Sonuç bir halkayla verilir.
import * as tw from '../core/tween.js';
import { sfx } from '../core/audio.js';
import { STRUCT } from '../data/cells.js';
import { QUIZ, QUIZ_LEN, RULE_KEYS } from '../data/content.js';
import * as K from '../ui/kit.js';
import { camOf, caption, createDemo, dizHtml, setView, sync } from './common.js';

export function buildQuiz(app) {
  const { D, H } = app;
  const demo = createDemo(app, { sound: true, chime: true });
  let items = [];
  let idx = 0;
  let score = 0;
  let answered = false;
  let ui = null;
  let opts = null;
  let note = null;

  function setScene(set) {
    demo.stop();
    tw.clearScope('quiz');
    D.setCell(set.cell);
    D.clear();
    D.highlight(null);
    if (set.list) for (const key of set.list) D.put(key, null, 0);
    else D.fillTo(set.n || 0);
    setView(app, set.view || 'kesit', true);
    sync(app);
    if (set.hatali) {
      // bilerek hatalı kurulmuş maket: yapı sayısı yerine soru işareti görünür, rozetler beklemede kalır
      H.setDiz(dizHtml(D, true));
      H.lights({ katman: 'idle', tur: 'idle', gorev: 'idle' });
    }
    if (set.hi) D.highlight(set.hi);
  }

  /** Yanıttan sonra doğrusu gösterilir: fazla yapı çıkar, eksik yapı gelir, katmanlar açılır ya da yol izlenir. */
  function reveal(item) {
    const r = item.reveal;
    if (!r) return;
    const later = (sec, fn) => tw.after(sec, fn, 'quiz');
    later(0.9, () => {
      let t = 0;
      if (r.hi) {
        D.highlight(r.hi);
        t += 1.0;
      }
      if (r.view) setView(app, r.view);
      if (r.eject) {
        later(t, () => D.eject(r.eject, 0.5));
        t += 0.7;
        later(t, () => {
          D.highlight(null);
          sync(app);
        });
      }
      if (r.put) {
        later(t, () => {
          D.put(r.put, D.point(1.25, 1.05, 0.7), 0.5);
          sfx.play('yapi', D.count() - 1, true);
          sync(app, { blink: RULE_KEYS });
        });
        later(t + 0.36, () => D.burst(r.put, true));
        t += 1.5;
      }
      if (r.note) later(t + 0.1, () => caption(app, r.note[0], r.note[1], 5));
      if (r.travel) {
        demo.loop((d) => {
          d.travel();
          d.wait(1.6);
        });
      }
    });
  }

  function ask() {
    answered = false;
    const it = items[idx];
    setScene(it.set);
    opts = K.options(it.opts, answer);
    note = K.callout();
    ui.head({ caption: `Soru ${idx + 1} / ${items.length}`, accessory: K.progress(idx, items.length) });
    ui.peek(K.h('p', 'pk-title', it.q), { compactOnly: true });
    ui.body(K.h('p', 'q big', it.q), opts.el, note.el);
    ui.foot();
  }

  function answer(v) {
    if (answered) return;
    answered = true;
    const it = items[idx];
    const ok = v === it.a;
    if (ok) {
      score++;
      sfx.play('dogru');
    } else {
      sfx.play('yanlis');
      opts.mark(v, 'no');
    }
    opts.mark(it.a, 'ok');
    opts.lock();
    // hatalı maket sorularında çiğnenen fikrin rozeti kırmızı yanar
    if (it.fikir) H.lights({ [it.fikir]: 'bad' }, [it.fikir]);
    note.set({ kind: ok ? 'ok' : 'no', title: ok ? 'Doğru' : `Doğru yanıt: ${it.opts[it.a]}`, text: it.why });
    reveal(it);
    const last = idx === items.length - 1;
    ui.head({ caption: `Soru ${idx + 1} / ${items.length}`, accessory: K.progress(idx + 1, items.length) });
    ui.foot(
      K.button({
        label: last ? 'Sonucu gör' : 'Sonraki soru',
        kind: 'prominent',
        id: 'c-nextq',
        on: () => {
          tw.clearScope('quiz');
          if (last) result();
          else {
            idx++;
            ask();
          }
        },
      }),
    );
    if (!ui.isSide() && ui.getDetent() === 'compact') ui.detent('medium');
  }

  function result() {
    setScene({ cell: 'bitki', n: 99 });
    const n = items.length;
    let text = 'Öğren bölümündeki gösterimleri yeniden izle, sonra tekrar dene.';
    if (score >= Math.ceil(n * 0.85)) {
      text = 'Konuyu kavramışsın.';
      ui.celebrate();
      sfx.play('kutlama');
    } else if (score >= Math.ceil(n * 0.6)) {
      text = 'İyi gidiyorsun. Yanlış yaptığın soruların fikirlerine Öğren bölümünde bir kez daha göz at.';
    }
    const box = K.h('div', 'result');
    box.append(K.ring(score, n), K.h('h1', 'title', `${n} sorudan ${score} doğru`), K.h('p', 'lead', text));
    ui.head({ caption: 'Sonuç' });
    ui.peek(K.h('p', 'pk-title', `${n} sorudan ${score} doğru`), { compactOnly: true });
    ui.body(box);
    ui.foot(K.button({ label: 'Yeniden dene', kind: 'prominent', id: 'c-again', on: start }));
    answered = true;
  }

  function start() {
    items = QUIZ.slice();
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    items = items.slice(0, QUIZ_LEN);
    idx = 0;
    score = 0;
    ask();
  }

  if (window.__TEST__) {
    app._quiz = (order) => {
      items = order.map((i) => QUIZ[i]);
      idx = 0;
      score = 0;
      ask();
    };
  }

  return {
    detent: 'medium',
    steps: [
      {
        title: 'Test',
        cam: camOf([0.3, 0.6, 1]),
        enter(u) {
          ui = u;
          for (const k of RULE_KEYS) H.lock(k, false);
          start();
        },
        exit() {
          demo.stop();
          tw.clearScope('quiz');
          D.highlight(null);
          ui = null;
        },
        /** Yanıt verildikten sonra dokunulan yapının adı görünür. */
        tap(key) {
          if (answered && key && app.viewMode !== 'katman') caption(app, key, STRUCT[key].ad, 2);
        },
        update(dt) {
          demo.update(dt);
        },
      },
    ],
  };
}
