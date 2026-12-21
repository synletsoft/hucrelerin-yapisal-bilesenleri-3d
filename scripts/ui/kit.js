// Arayüz bileşenleri: simgeler, düğme, bölümlü denetim, anahtar, adımlayıcı, gruplu liste,
// yanıt satırları, sayfa noktaları, ilerleme çubuğu, sonuç halkası, menü ve açılır not.
import { sfx } from '../core/audio.js';
import { CELLS } from '../data/cells.js';

export const h = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
};

// ---------- simgeler (24 × 24, çizgi kalınlığı 2) ----------
const PATHS = {
  ellipsis: '<g fill="currentColor" stroke="none"><circle cx="5.4" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18.6" cy="12" r="1.9"/></g>',
  chevronLeft: '<path d="M14.6 5.4 8 12l6.6 6.6"/>',
  restart: '<path d="M4.6 12.4a7.4 7.4 0 1 0 2.4-5.9"/><path d="M4.4 4.3v4.4h4.4"/>',
  speaker: '<path d="M4 9.6h3l4.2-3.5v11.8L7 14.4H4z" fill="currentColor"/><path d="M14.7 9.3a4 4 0 0 1 0 5.4"/><path d="M17.3 6.7a7.6 7.6 0 0 1 0 10.6"/>',
  speakerOff: '<path d="M4 9.6h3l4.2-3.5v11.8L7 14.4H4z" fill="currentColor"/><path d="m15.3 9.6 4.8 4.8M20.1 9.6l-4.8 4.8"/>',
  expand: '<path d="M14.2 4.5h5.3v5.3"/><path d="m19.5 4.5-5.7 5.7"/><path d="M9.8 19.5H4.5v-5.3"/><path d="m4.5 19.5 5.7-5.7"/>',
  compress: '<path d="M19.3 9.9H14V4.6"/><path d="m14 9.9 5.7-5.7"/><path d="M4.7 14.1H10v5.3"/><path d="m10 14.1-5.7 5.7"/>',
  share: '<path d="M12 14.6V3.9"/><path d="m8.2 7.3 3.8-3.6 3.8 3.6"/><path d="M7.6 10.4H6.5a2 2 0 0 0-2 2v6.1a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6.1a2 2 0 0 0-2-2h-1.1"/>',
  info: '<circle cx="12" cy="12" r="8.4"/><path d="M12 11.1v5.1"/><circle cx="12" cy="7.9" r="1.15" fill="currentColor" stroke="none"/>',
  check: '<path d="m5.4 12.7 4.2 4.2 9-9.6"/>',
  chevL: '<path d="m14.6 5.4-6.6 6.6 6.6 6.6"/>',
  chevR: '<path d="m9.4 5.4 6.6 6.6-6.6 6.6"/>',
  chevD: '<path d="m6.4 9.4 5.6 5.6 5.6-5.6"/>',
  play: '<path d="M8 5.6v12.8l10.4-6.4z" fill="currentColor"/>',
  pause: '<path d="M8.4 5.8v12.4M15.6 5.8v12.4" stroke-width="3"/>',
  prevS: '<path d="M6.4 5.8v12.4"/><path d="M18 6.2v11.6l-8.6-5.8z" fill="currentColor"/>',
  nextS: '<path d="M17.6 5.8v12.4"/><path d="M6 6.2v11.6l8.6-5.8z" fill="currentColor"/>',
  xmark: '<path d="m6.6 6.6 10.8 10.8M17.4 6.6 6.6 17.4"/>',
  minus: '<path d="M6 12h12"/>',
  plus: '<path d="M12 6v12M6 12h12"/>',
  lock: '<rect x="5.6" y="10.6" width="12.8" height="9.2" rx="2.4" fill="currentColor" stroke="none"/><path d="M8.6 10.6V8.1a3.4 3.4 0 0 1 6.8 0v2.5"/>',
  // görünüm: açık (güneş) ve koyu (ay)
  sun: '<circle cx="12" cy="12" r="4.1" fill="currentColor" stroke="none"/><path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5 7 7M17 17l1.5 1.5M5.5 18.5 7 17M17 7l1.5-1.5"/>',
  moon: '<path d="M19.6 14.6A8.1 8.1 0 0 1 9.4 4.4a8.1 8.1 0 1 0 10.2 10.2z" fill="currentColor"/>',
  // fikir simgeleri: üst üste katmanlar, çekirdekli hücre, birbirine bağlı yapı ve görev
  katman: '<path d="M12 3.6 3.6 8 12 12.4 20.4 8z"/><path d="m3.6 12 8.4 4.4 8.4-4.4"/><path d="m3.6 16 8.4 4.4 8.4-4.4"/>',
  tur: '<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="3.1" fill="currentColor" stroke="none"/>',
  gorev: '<circle cx="6.6" cy="12" r="3.3"/><circle cx="17.4" cy="12" r="3.3" fill="currentColor"/><path d="M9.9 12h4.2"/>',
};
export const icon = (name, cls = '') =>
  `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PATHS[name]}</svg>`;

// ---------- hücre simgesi ----------
const GLYPH_R = { 2: [12.4, 9.5], 3: [12.6, 9, 6.3], 4: [12.8, 9.7, 6.6, 4.2] };
/**
 * Hücrenin katman dizisi: dıştan içe iç içe halkalar, ortada sitoplazma. Renkler katman renkleridir;
 * on[k] === false olan (henüz yerleşmemiş) katman soluk çizilir.
 */
export function cellGlyph(id, on = {}) {
  const L = CELLS[id].katmanlar;
  const R = GLYPH_R[L.length];
  let s = '';
  L.forEach((k, i) => {
    const o = on[k] === false ? ' opacity=".26"' : '';
    s += i === L.length - 1 ? `<circle cx="15" cy="15" r="${R[i]}" fill="var(--${k})"${o}/>` : `<circle cx="15" cy="15" r="${R[i]}" fill="none" stroke="var(--${k})" stroke-width="2.3"${o}/>`;
  });
  return `<svg class="glyph" viewBox="0 0 30 30" aria-hidden="true">${s}</svg>`;
}

// ---------- düğme ----------
/** kind: 'prominent' (dolu, birincil eylem) | 'tinted' (renkli zemin) | 'plain' (yalnızca yazı) */
export function button({ label, kind = 'tinted', on, id, glyph }) {
  const b = h('button', `btn ${kind}`, (glyph ? icon(glyph) : '') + `<span>${label}</span>`);
  b.type = 'button';
  if (id) b.id = id;
  b.addEventListener('click', () => {
    sfx.play('click');
    on();
  });
  return b;
}

// ---------- bölümlü denetim ----------
/** items: [{ v, label }]. Seçim, kayan bir cam parçayla gösterilir; ok tuşlarıyla da değişir. */
export function segmented(items, { value, on, label, cls = '' }) {
  const el = h('div', `seg ${cls}`.trim());
  el.setAttribute('role', 'tablist');
  if (label) el.setAttribute('aria-label', label);
  const thumb = h('i', 'thumb');
  thumb.setAttribute('aria-hidden', 'true');
  el.appendChild(thumb);
  let current = value;
  const btns = items.map((it) => {
    const b = h('button', 'seg-b', it.label);
    b.type = 'button';
    b.dataset.v = it.v;
    b.setAttribute('role', 'tab');
    b.addEventListener('click', () => {
      if (String(current) === String(it.v)) return;
      sfx.play('click');
      on(it.v);
    });
    el.appendChild(b);
    return b;
  });
  const place = () => {
    const b = btns.find((x) => x.dataset.v === String(current));
    if (!b || !b.offsetWidth) return;
    el.style.setProperty('--x', `${b.offsetLeft}px`);
    el.style.setProperty('--w', `${b.offsetWidth}px`);
  };
  const set = (v) => {
    current = v;
    btns.forEach((b) => {
      const sel = b.dataset.v === String(v);
      b.setAttribute('aria-selected', sel ? 'true' : 'false');
      b.tabIndex = sel ? 0 : -1;
    });
    place();
  };
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = btns.findIndex((b) => b.dataset.v === String(current));
    const n = btns[(i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length];
    e.preventDefault();
    e.stopPropagation();
    n.focus();
    n.click();
  });
  new ResizeObserver(place).observe(el);
  set(value);
  return { el, set, place };
}

// ---------- anahtar ----------
export function switchRow({ label, value, on, id }) {
  const r = h('label', 'row sw-row');
  const b = h('button', 'sw');
  b.type = 'button';
  if (id) b.id = id;
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-checked', value ? 'true' : 'false');
  b.setAttribute('aria-label', label);
  b.addEventListener('click', () => {
    const v = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', String(v));
    sfx.play('click');
    on(v);
  });
  r.append(h('span', 'k', label), b);
  return r;
}

// ---------- adımlayıcı ----------
export function stepper({ onMinus, onPlus, minusLabel, plusLabel }) {
  const el = h('div', 'stepper');
  el.setAttribute('role', 'group');
  const mk = (glyph, label, fn) => {
    const b = h('button', 'st-b', icon(glyph));
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.title = label;
    b.addEventListener('click', fn);
    return b;
  };
  const minus = mk('minus', minusLabel, onMinus);
  const plus = mk('plus', plusLabel, onPlus);
  el.append(minus, h('i', 'st-sep'), plus);
  return { el, minus, plus };
}

// ---------- gruplu liste ----------
export const group = (...rows) => {
  const g = h('div', 'group');
  g.append(...rows.filter(Boolean));
  return g;
};
/** Solda ad, sağda değer. Değer öğesi v olarak döner. */
export function row(label, valueHtml = '') {
  const el = h('div', 'row');
  const v = h('span', 'v', valueHtml);
  el.append(h('span', 'k', label), v);
  return { el, v };
}
export const heading = (text) => h('h3', 'gh', text);
export const footnote = (html, cls = '') => h('p', `fn ${cls}`.trim(), html);

// ---------- geri bildirim kutusu ----------
/** set({ kind: 'ok' | 'no' | 'info', title, text }) ya da set(null). */
export function callout() {
  const el = h('div', 'callout');
  el.hidden = true;
  el.setAttribute('aria-live', 'polite');
  return {
    el,
    set(m) {
      el.hidden = !m;
      if (!m) return;
      el.dataset.kind = m.kind || 'info';
      const glyph = m.kind === 'ok' ? 'check' : m.kind === 'no' ? 'xmark' : 'info';
      el.innerHTML = `<span class="co-i">${icon(glyph)}</span><div>${m.title ? `<b>${m.title}</b>` : ''}${m.text ? `<p>${m.text}</p>` : ''}</div>`;
    },
  };
}

// ---------- yanıt satırları ----------
/** items: [html]. on(i) dokunulan seçeneğin sırasını verir. mark(i, 'ok' | 'no') sonucu işaretler. */
export function options(items, on, label = 'Yanıtını seç') {
  const el = h('div', 'group opts');
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', label);
  const btns = items.map((html, i) => {
    const b = h('button', 'row opt', `<span class="k">${html}</span><span class="mk" aria-hidden="true"></span>`);
    b.type = 'button';
    b.dataset.v = i;
    b.addEventListener('click', () => {
      sfx.play('click');
      on(i);
    });
    el.appendChild(b);
    return b;
  });
  return {
    el,
    mark(i, state) {
      const b = btns[i];
      b.classList.add(state);
      b.disabled = true;
      b.querySelector('.mk').innerHTML = icon(state === 'ok' ? 'check' : 'xmark');
      b.setAttribute('aria-label', `${b.querySelector('.k').textContent}: ${state === 'ok' ? 'doğru' : 'yanlış'}`);
    },
    lock() {
      btns.forEach((b) => (b.disabled = true));
    },
  };
}

// ---------- sayfa noktaları, ilerleme, sonuç halkası ----------
export function dots(n, i) {
  const el = h('div', 'dots');
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', `Adım ${i + 1} / ${n}`);
  for (let k = 0; k < n; k++) el.appendChild(h('i', k === i ? 'on' : ''));
  return el;
}
export function progress(done, total) {
  const el = h('div', 'prog');
  el.setAttribute('role', 'progressbar');
  el.setAttribute('aria-valuemin', '0');
  el.setAttribute('aria-valuemax', String(total));
  el.setAttribute('aria-valuenow', String(done));
  const bar = h('i');
  bar.style.width = `${(done / total) * 100}%`;
  el.appendChild(bar);
  return el;
}
export function ring(score, total) {
  const R = 52;
  const C = 2 * Math.PI * R;
  const el = h('div', 'ring');
  el.innerHTML =
    `<svg viewBox="0 0 128 128" aria-hidden="true"><circle class="rt" cx="64" cy="64" r="${R}"/>` +
    `<circle class="rv" cx="64" cy="64" r="${R}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - score / total)).toFixed(1)}" transform="rotate(-90 64 64)"/></svg>` +
    `<div class="rn"><b>${score}</b><span>/ ${total}</span></div>`;
  return el;
}

// ---------- menü ve açılır not ----------
/**
 * Bir düğmeye bağlı açılır menü. show(anchor, items):
 * items: [{ label, glyph, on, checked?, sep? }]. Dışarı dokununca ya da Esc ile kapanır.
 */
export function createMenu(el, host) {
  let anchor = null;
  const rows = () => [...el.querySelectorAll('.mi')];
  function hide(refocus = true) {
    if (el.hidden) return;
    el.classList.remove('open');
    el.hidden = true;
    if (anchor) {
      anchor.setAttribute('aria-expanded', 'false');
      if (refocus) anchor.focus({ preventScroll: true });
    }
    anchor = null;
  }
  function show(a, items) {
    anchor = a;
    el.replaceChildren();
    for (const it of items) {
      if (it.sep) el.appendChild(h('i', 'ms'));
      const check = it.checked != null;
      const b = h('button', 'mi', `<span class="mc">${check && it.checked ? icon('check') : ''}</span><span class="ml">${it.label}</span>${icon(it.glyph, 'mg')}`);
      b.type = 'button';
      b.setAttribute('role', check ? 'menuitemcheckbox' : 'menuitem');
      if (check) b.setAttribute('aria-checked', it.checked ? 'true' : 'false');
      b.addEventListener('click', () => {
        hide();
        it.on();
      });
      el.appendChild(b);
    }
    el.hidden = false;
    const hr = host.getBoundingClientRect();
    const ar = a.getBoundingClientRect();
    el.style.top = `${ar.bottom - hr.top + 8}px`;
    el.style.right = `${Math.max(8, hr.right - ar.right)}px`;
    el.style.maxHeight = `${hr.bottom - ar.bottom - 20}px`;
    a.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => el.classList.add('open'));
    rows()[0].focus({ preventScroll: true });
  }
  el.addEventListener('keydown', (e) => {
    const r = rows();
    const i = r.indexOf(document.activeElement);
    if (e.key === 'Escape') hide();
    else if (e.key === 'ArrowDown') r[(i + 1) % r.length].focus();
    else if (e.key === 'ArrowUp') r[(i + r.length - 1) % r.length].focus();
    else if (e.key === 'Tab') hide(false);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (el.hidden || el.contains(e.target) || (anchor && anchor.contains(e.target))) return;
      hide(false);
    },
    true,
  );
  window.addEventListener('blur', () => hide(false));
  return { show, hide, isOpen: () => !el.hidden };
}

/** Bir öğenin altında kısa açıklama gösteren açılır not. */
export function createPopover(el, host) {
  let anchor = null;
  function hide() {
    el.hidden = true;
    el.classList.remove('open');
    if (anchor) anchor.setAttribute('aria-expanded', 'false');
    anchor = null;
  }
  function show(a, html) {
    if (anchor === a) {
      hide();
      return;
    }
    hide();
    anchor = a;
    el.innerHTML = html;
    el.hidden = false;
    const hr = host.getBoundingClientRect();
    const ar = a.getBoundingClientRect();
    const w = el.offsetWidth;
    const cx = ar.left + ar.width / 2 - hr.left;
    const left = Math.max(10, Math.min(hr.width - w - 10, cx - w / 2));
    el.style.left = `${left}px`;
    el.style.top = `${ar.bottom - hr.top + 10}px`;
    el.style.setProperty('--ax', `${Math.max(18, Math.min(w - 18, cx - left))}px`);
    a.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => el.classList.add('open'));
  }
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (el.hidden || el.contains(e.target) || (anchor && anchor.contains(e.target))) return;
      hide();
    },
    true,
  );
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !el.hidden) hide();
  });
  return { show, hide };
}
