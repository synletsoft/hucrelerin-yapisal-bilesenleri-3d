// Durum adası: sahnenin üstünde yüzen cam kapsül. Solda hücre, katman dizisi ve yerleşen yapı sayısı,
// sağda üç fikrin rozeti durur (sönük: beklemede, yeşil: uyuldu, kırmızı: çiğnendi).
// Kural çiğnenince adanın altında kısa bir açıklama açılır. Rozete dokununca fikrin tanımı görünür.
import { RULES, RULE_KEYS, RULE_LOCKED } from '../data/content.js';
import { h, icon } from './kit.js';

export function createHud(root, popover) {
  const island = h('div', 'glass');
  island.id = 'island';
  const main = h('div', 'is-main', '&nbsp;');
  const rules = h('div', 'is-rules');
  const msg = h('div', 'is-msg glass');
  msg.hidden = true;
  island.append(main, rules);
  root.append(island, msg);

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
