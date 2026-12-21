// Bilgi paneli. Dar ekranda alttan açılan, tutamaçlı bir sayfadır (küçük / orta / büyük durak);
// geniş ekranda sağda duran bir denetçi panelidir. Bölümler içeriği başlık, özet satırı, gövde
// ve alt eylem olarak verir.
import { sfx } from '../core/audio.js';
import { isQuick } from '../core/tween.js';
import { SIDE_QUERY } from '../scene/stage.js';
import { h, icon } from './kit.js';

const $ = (sel) => document.querySelector(sel);
const ORDER = ['compact', 'medium', 'large'];

export function createUI(stage) {
  const sheet = $('#sheet');
  const grab = $('#grab');
  const back = $('#sh-back');
  const cap = $('#sh-cap');
  const acc = $('#sh-acc');
  const peek = $('#sh-peek');
  const body = $('#sh-body');
  const foot = $('#sh-foot');
  const toast = $('#toast');
  const mq = matchMedia(SIDE_QUERY);
  let detent = 'medium';
  let toastTimer = 0;
  let settle = 0;
  let onBack = null;

  back.innerHTML = icon('chevronLeft');
  back.addEventListener('click', () => {
    sfx.play('click');
    if (onBack) onBack();
  });

  // ---------- duraklar ----------
  /** Durağın doğal yüksekliği (piksel). */
  function heightOf(d) {
    const keepH = sheet.style.height;
    const keepD = sheet.dataset.detent;
    const keepT = sheet.style.transition;
    sheet.style.transition = 'none';
    sheet.style.height = '';
    sheet.dataset.detent = d;
    const v = sheet.offsetHeight;
    sheet.dataset.detent = keepD;
    sheet.style.height = keepH;
    void sheet.offsetHeight;
    sheet.style.transition = keepT;
    return v;
  }

  function setDetent(d, animate = true) {
    detent = d;
    clearTimeout(settle);
    if (mq.matches) {
      sheet.dataset.detent = 'side';
      sheet.style.height = '';
      return;
    }
    grab.setAttribute('aria-expanded', d === 'compact' ? 'false' : 'true');
    const from = sheet.offsetHeight;
    sheet.style.transition = 'none';
    sheet.dataset.detent = d;
    sheet.style.height = '';
    const to = sheet.offsetHeight;
    if (!animate || isQuick() || Math.abs(to - from) < 2) {
      void sheet.offsetHeight;
      sheet.style.transition = '';
      return;
    }
    sheet.style.height = `${from}px`;
    void sheet.offsetHeight;
    sheet.style.transition = '';
    sheet.style.height = `${to}px`;
    settle = setTimeout(() => {
      sheet.style.height = '';
    }, 480);
  }
  mq.addEventListener('change', () => setDetent(detent, false));

  // tutamaç: dokununca durak değişir, sürükleyince sayfa parmağı izler ve en yakın durağa oturur
  let drag = null;
  const startDrag = (e) => {
    if (mq.matches || (e.button != null && e.button > 0)) return;
    if (e.target.closest('button, a, input, .stepper')) return;
    drag = { y: e.clientY, h: sheet.offsetHeight, moved: false, t: performance.now(), lastY: e.clientY, v: 0 };
    drag.stops = ORDER.map((d) => [d, heightOf(d)]);
  };
  grab.addEventListener('pointerdown', startDrag);
  $('#sh-head').addEventListener('pointerdown', startDrag);
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dy) < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      clearTimeout(settle);
      sheet.style.transition = 'none';
      sheet.dataset.detent = 'drag'; // sürüklerken içerik görünür ve yükseklik serbesttir
    }
    const now = performance.now();
    drag.v = (e.clientY - drag.lastY) / Math.max(1, now - drag.t);
    drag.lastY = e.clientY;
    drag.t = now;
    const lo = drag.stops[0][1];
    const hi = drag.stops[2][1];
    sheet.style.height = `${Math.max(lo - 12, Math.min(hi + 12, drag.h - dy))}px`;
  });
  let dragged = 0; // sürüklemenin bitişindeki dokunuş, durak değiştirme sayılmaz
  const endDrag = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.moved) return;
    dragged = performance.now();
    // bırakılan yükseklik ve hız, hedef durağı belirler
    const hNow = sheet.offsetHeight - d.v * 180;
    let best = d.stops[0];
    for (const s of d.stops) if (Math.abs(s[1] - hNow) < Math.abs(best[1] - hNow)) best = s;
    sheet.style.transition = '';
    const from = sheet.offsetHeight;
    detent = best[0];
    sheet.dataset.detent = detent;
    grab.setAttribute('aria-expanded', detent === 'compact' ? 'false' : 'true');
    sheet.style.height = `${from}px`;
    void sheet.offsetHeight;
    sheet.style.height = `${best[1]}px`;
    clearTimeout(settle);
    settle = setTimeout(() => {
      sheet.style.height = '';
    }, 480);
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  const toggle = () => {
    if (performance.now() - dragged < 350) return;
    sfx.play('click');
    setDetent(detent === 'compact' ? 'medium' : 'compact');
  };
  grab.addEventListener('click', toggle);
  grab.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle();
    }
  });

  return {
    sheet,
    /** Başlık satırı: küçük ad, sağında ek öğe (noktalar, ilerleme), solunda geri düğmesi. */
    head({ caption = '', accessory = null, onBack: fn = null } = {}) {
      cap.textContent = caption;
      acc.replaceChildren();
      if (accessory) acc.appendChild(accessory);
      onBack = fn;
      back.hidden = !fn;
      $('#sh-head').hidden = !caption && !accessory && !fn;
    },
    /** Küçük durakta da görünen özet satırı. compactOnly: yalnızca sayfa küçükken görünür. */
    peek(node = null, { compactOnly = false } = {}) {
      peek.replaceChildren();
      if (node) peek.appendChild(node);
      peek.classList.toggle('only-compact', compactOnly);
      peek.hidden = !node;
    },
    body(...nodes) {
      body.replaceChildren(...nodes.filter(Boolean));
      body.scrollTop = 0;
    },
    foot(...nodes) {
      const list = nodes.filter(Boolean);
      foot.replaceChildren(...list);
      foot.hidden = !list.length;
    },
    detent: setDetent,
    getDetent: () => detent,
    isSide: () => mq.matches,
    /** Konfeti. */
    celebrate() {
      if (isQuick()) return;
      const box = h('div', 'confetti');
      // beyaz zeminde soluk kalmasın diye açık görünümde doygun tonlar kullanılır
      const colors =
        document.documentElement.dataset.theme === 'light'
          ? ['#ff6b60', '#ffa51f', '#34a8ff', '#f59a00', '#8f7bf0', '#30c257', '#ffc400']
          : ['#ff8f88', '#ffcf8b', '#72ceff', '#ffb43b', '#b9a6ff', '#32d74b', '#ffe21a'];
      for (let i = 0; i < 36; i++) {
        const p = h('i');
        p.style.left = `${6 + Math.random() * 88}%`;
        p.style.background = colors[i % colors.length];
        p.style.animationDelay = `${Math.random() * 0.3}s`;
        p.style.setProperty('--dx', `${(Math.random() - 0.5) * 200}px`);
        p.style.setProperty('--r', `${Math.random() * 720 - 360}deg`);
        box.appendChild(p);
      }
      stage.appendChild(box);
      setTimeout(() => box.remove(), 2100);
    },
    /** Ekran okuyucuya kısa bildirim (görünür bir karşılığı başka yerde vardır). */
    announce(text) {
      $('#live').textContent = text;
    },
    toast(msg, ms = 2400) {
      toast.textContent = msg;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), ms);
    },
  };
}
