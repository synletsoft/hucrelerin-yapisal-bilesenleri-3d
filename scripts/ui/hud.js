// Durum adası: sahnenin üstünde yüzen cam kapsül. Solda hücre, katman dizisi ve yerleşen yapı sayısı,
// sağda üç fikrin rozeti durur (sönük: beklemede, yeşil: uyuldu, kırmızı: çiğnendi).
// Kural çiğnenince adanın altında kısa bir açıklama açılır. Rozete dokununca fikrin tanımı görünür.
import { RULES, RULE_KEYS, RULE_LOCKED } from '../data/content.js';
import { CELLS, CELL_KEYS, TIP_AD } from '../data/cells.js';
import { h, icon, cellGlyph } from './kit.js';
import { sfx } from '../core/audio.js';

export function createHud(root, popover) {
  const island = h('div', 'glass');
  island.id = 'island';
  const main = h('div', 'is-main', '&nbsp;');
  const rules = h('div', 'is-rules');
  const msg = h('div', 'is-msg glass');
  msg.hidden = true;
  // Öğren'de adımlar arasında geçiş okları; hücre adına basınca hücre menüsü açılır
  const prevB = h('button', 'is-nav prev', icon('chevL'));
  const nextB = h('button', 'is-nav next', icon('chevR'));
  const playB = h('button', 'is-nav play', icon('pause'));
  prevB.type = nextB.type = playB.type = 'button';
  // Öğren'de: ‹ ⏯ › bir küme; oklar seçili hücrenin katmanları arasında gezer, ortadaki düğme gösterimi oynatır / durdurur
  const ctl = h('div', 'is-ctl');
  ctl.append(prevB, playB, nextB);
  ctl.hidden = true;
  const pickB = h('button', 'is-pick');
  pickB.type = 'button';
  pickB.setAttribute('aria-haspopup', 'menu');
  pickB.setAttribute('aria-expanded', 'false');
  pickB.append(main, h('span', 'is-chev', icon('chevD')));
  const cmenu = h('div', 'cell-menu glass');
  cmenu.setAttribute('role', 'menu');
  cmenu.hidden = true;
  island.append(ctl, pickB, rules);
  root.append(island, cmenu, msg);
  let nav = null;
  const closeMenu = () => {
    cmenu.hidden = true;
    pickB.setAttribute('aria-expanded', 'false');
  };
  const openMenu = () => {
    const cur = nav && nav.cur ? nav.cur() : null;
    cmenu.replaceChildren(
      ...CELL_KEYS.map((id) => {
        const b = h('button', 'cm-i' + (id === cur ? ' on' : ''), `${cellGlyph(id)}<span><b>${CELLS[id].ad}</b><small>${TIP_AD[CELLS[id].tip]}</small></span><i>${icon('check')}</i>`);
        b.type = 'button';
        b.setAttribute('role', 'menuitemradio');
        b.setAttribute('aria-checked', id === cur ? 'true' : 'false');
        b.addEventListener('click', () => {
          closeMenu();
          sfx.play('click');
          if (nav && nav.pick) nav.pick(id);
        });
        return b;
      }),
    );
    cmenu.hidden = false;
    pickB.setAttribute('aria-expanded', 'true');
    cmenu.querySelector('.on, .cm-i').focus({ preventScroll: true });
  };
  pickB.addEventListener('click', () => {
    if (!nav || !nav.pick) return;
    if (cmenu.hidden) openMenu();
    else closeMenu();
  });
  cmenu.addEventListener('keydown', (e) => {
    const items = [...cmenu.querySelectorAll('.cm-i')];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') {
      closeMenu();
      pickB.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    }
  });
  window.addEventListener('pointerdown', (e) => {
    if (!cmenu.hidden && !cmenu.contains(e.target) && !pickB.contains(e.target)) closeMenu();
  }, true);
  prevB.addEventListener('click', () => nav && nav.prev && nav.prev());
  nextB.addEventListener('click', () => nav && nav.next && nav.next());
  playB.addEventListener('click', () => nav && nav.play && nav.play());
  const setPlay = (playing) => {
    playB.innerHTML = icon(playing ? 'pause' : 'play');
    playB.setAttribute('aria-label', playing ? 'Gösterimi durdur' : 'Gösterimi oynat');
    playB.title = playing ? 'Durdur' : 'Oynat';
    playB.classList.toggle('paused', !playing);
  };

  const badges = {};
  const state = {};
  const locked = {};
  for (const k of RULE_KEYS) {
    state[k] = 'idle';
    locked[k] = false;
  }

  const paint = (k) => {
    const b = badges[k];
    const r = RULES[k];
    b.innerHTML = locked[k] ? `${icon('lock')}<span>?</span>` : `${icon(k)}<span>${r.kisa_ad}</span>`;
    b.classList.toggle('locked', locked[k]);
    const durum = locked[k] ? 'henüz keşfedilmedi' : state[k] === 'ok' ? 'uyuldu' : state[k] === 'bad' ? 'çiğnendi' : 'beklemede';
    b.setAttribute('aria-label', locked[k] ? 'Keşfedilmemiş fikir' : `${r.ad}: ${durum}`);
  };
  for (const k of RULE_KEYS) {
    const b = h('button', 'badge');
    b.type = 'button';
    b.dataset.k = k;
    b.setAttribute('aria-haspopup', 'dialog');
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', () => {
      const r = RULES[k];
      popover.show(b, locked[k] ? `<p>${RULE_LOCKED}</p>` : `<b>${r.ad}</b><p>${r.tanim}</p>`);
    });
    badges[k] = b;
    paint(k);
    rules.appendChild(b);
  }

  let msgTimer = 0;
  return {
    state,
    /**
     * Adanın düğmeleri. o: { prev, next, canPrev, canNext, pick(id), cur() } ya da null.
     * prev/next verilirse oklar görünür; pick verilirse hücre adı menü açan düğme olur.
     */
    nav(o) {
      nav = o;
      closeMenu();
      const arrows = !!(o && (o.prev || o.next));
      ctl.hidden = !arrows;
      if (arrows) {
        prevB.disabled = !o.canPrev;
        nextB.disabled = !o.canNext;
        playB.hidden = !o.play;
        setPlay(o.playing ? o.playing() : false);
        const [lp, ln] = o.labels || ['Önceki', 'Sonraki'];
        prevB.setAttribute('aria-label', lp);
        nextB.setAttribute('aria-label', ln);
        prevB.title = lp;
        nextB.title = ln;
      }
      const pick = !!(o && o.pick);
      pickB.disabled = !pick;
      pickB.classList.toggle('on', pick);
      pickB.setAttribute('aria-label', pick ? 'Hücre seç' : '');
      island.classList.toggle('has-nav', arrows);
    },
    /** Ortadaki düğmenin simgesi: oynuyor mu. */
    playing(p) {
      setPlay(p);
    },
    show(on) {
      root.hidden = !on;
      if (!on) popover.hide();
    },
    /** Rozetlerin durumunu günceller; blink listesindekiler kısa bir vurguyla öne çıkar. */
    lights(next, blink = []) {
      Object.assign(state, next);
      for (const k of RULE_KEYS) {
        const b = badges[k];
        b.classList.toggle('ok', state[k] === 'ok');
        b.classList.toggle('bad', state[k] === 'bad');
        paint(k);
        if (blink.includes(k)) {
          b.classList.remove('pulse');
          void b.offsetWidth; // animasyonu yeniden başlat
          b.classList.add('pulse');
        }
      }
    },
    /** Keşfedilmemiş fikir kilitli görünür; keşfedilince adıyla açılır. */
    lock(k, on, pop = false) {
      if (locked[k] === on) return;
      locked[k] = on;
      paint(k);
      if (!on && pop) {
        badges[k].classList.remove('unlock');
        void badges[k].offsetWidth;
        badges[k].classList.add('unlock');
      }
    },
    setDiz(html, bad = false) {
      main.innerHTML = html;
      island.classList.toggle('bad', bad);
    },
    /** Adanın altında açılan kısa açıklama. m: { kind, title, text } ya da null. secs sonra kapanır. */
    alert(m, secs = 0) {
      clearTimeout(msgTimer);
      msg.hidden = !m;
      if (!m) return;
      msg.dataset.kind = m.kind || 'info';
      msg.innerHTML = `<b>${m.title}</b>${m.text ? `<span>${m.text}</span>` : ''}`;
      if (secs) msgTimer = setTimeout(() => (msg.hidden = true), secs * 1000);
    },
  };
}
