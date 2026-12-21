// Görünüm: açık (inci beyazı stüdyo) ya da koyu (laboratuvar stüdyosu).
// Kullanıcı seçmedikçe cihazın tercihi izlenir. Seçim cihazın tercihinden farklıysa hatırlanır;
// kullanıcı yeniden cihazın tercihiyle aynı görünüme dönerse oyun yine cihazı izlemeye başlar.
// ?gorunum=acik ya da ?gorunum=koyu bu açılış için görünümü belirler.

const KEY = 'synlet-hyb3d-gorunum';
const NAMES = ['light', 'dark'];
const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: light)') : null;
const system = () => (mq && mq.matches ? 'light' : 'dark');

let choice = null; // 'light' | 'dark' | null (cihazın tercihi)
try {
  const v = localStorage.getItem(KEY);
  if (NAMES.includes(v)) choice = v;
} catch {
  /* depolama yoksa cihazın tercihi izlenir */
}
const asked = { acik: 'light', koyu: 'dark' }[new URLSearchParams(location.search).get('gorunum')];
if (asked) choice = asked;

let name = choice || system();
const root = document.documentElement;
root.dataset.theme = name;

const listeners = new Set();

export const theme = {
  /** Etkin görünüm: 'light' | 'dark'. */
  get name() {
    return name;
  },
  /** Kullanıcının seçimi; cihaz izleniyorsa null. */
  get choice() {
    return choice;
  },
  /**
   * Görünümü değiştirir. remember=false ise seçim saklanmaz (cihazın tercihi değiştiğinde).
   * animate=false ise geçiş anında yapılır.
   */
  set(next, { remember = true, animate = true } = {}) {
    if (!NAMES.includes(next)) return;
    if (remember) {
      choice = next === system() ? null : next;
      try {
        if (choice) localStorage.setItem(KEY, choice);
        else localStorage.removeItem(KEY);
      } catch {
        /* depolama yoksa seçim yalnızca bu açılışta geçerlidir */
      }
    }
    if (next === name) return;
    name = next;
    // boyamayı dinleyici yapar (geçiş canlandırmasının içinde); dinleyici yoksa kök öğe burada güncellenir
    if (!listeners.size) root.dataset.theme = name;
    for (const fn of listeners) fn(name, animate);
  },
  toggle() {
    theme.set(name === 'light' ? 'dark' : 'light');
  },
  /** fn(name, animate): görünüm değiştiğinde çağrılır. */
  onChange(fn) {
    listeners.add(fn);
  },
};

if (mq && mq.addEventListener) {
  mq.addEventListener('change', () => {
    if (!choice) theme.set(system(), { remember: false });
  });
}
