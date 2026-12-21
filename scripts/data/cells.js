// Hücrelerin verisi: yapılar, görevleri, üç hücrenin yapı listeleri ve katman sırası.
// Arayüzden ve 3B sahneden habersizdir. Kural motoru (scene/cell.js) bu tabloları okur;
// validState ise aynı kuralı başka bir yoldan (katman komşuluğu üzerinden) yeniden hesaplar:
// sınamada motorun bıraktığı durum bununla karşılaştırılır.
// Program: Türkiye Yüzyılı Maarif Modeli, 9. sınıf biyoloji, 2. tema "Organizasyon" (BİY.9.2.1).

/**
 * Yapılar. tur: 'katman' (sınır katmanı), 'ortam' (sitoplazma), 'ic' (sitoplazmadaki yapı),
 * 'uzanti' (hücreden dışarı uzanan yapı). zarli: zarla çevrili organel. dna: kalıtım maddesini taşır.
 * gorev: görev halkasındaki kısa ad; is: görevin tek cümlelik anlatımı.
 */
export const STRUCT = {
  zar: { ad: 'Hücre zarı', kisa: 'Zar', tur: 'katman', gorev: 'Sınır', is: 'Hücreyi çevreler ve madde alışverişini denetler.' },
  sito: { ad: 'Sitoplazma', kisa: 'Sitoplazma', tur: 'ortam', gorev: 'İç ortam', is: 'Hücrenin içini dolduran, yapıları barındıran yarı akışkan ortamdır.' },
  duvar: { ad: 'Hücre duvarı', kisa: 'Duvar', tur: 'katman', gorev: 'Destek', is: 'Hücreye biçim ve dayanıklılık verir.' },
  kapsul: { ad: 'Kapsül', kisa: 'Kapsül', tur: 'katman', gorev: 'Koruma', is: 'Bakteriyi dış etkilerden korur.' },
  nukleoit: { ad: 'Nükleoit (DNA)', kisa: 'Nükleoit', tur: 'ic', dna: true, gorev: 'Kalıtım', is: 'Bakterinin DNA’sıdır; sitoplazmada, çevresinde zar olmadan durur.' },
  plazmit: { ad: 'Plazmit', kisa: 'Plazmit', tur: 'ic', gorev: 'Ek genler', is: 'Küçük, halkasal ek DNA’dır; bakteriye ek özellikler kazandırır.' },
  ribozom: { ad: 'Ribozom', kisa: 'Ribozom', tur: 'ic', gorev: 'Protein üretimi', is: 'Protein üretir.' },
  kamci: { ad: 'Kamçı', kisa: 'Kamçı', tur: 'uzanti', gorev: 'Hareket', is: 'Bakterinin hareket etmesini sağlar.' },
  pilus: { ad: 'Pilus', kisa: 'Pilus', tur: 'uzanti', gorev: 'Tutunma', is: 'Bakterinin yüzeylere tutunmasını sağlar.' },
  cekirdek: { ad: 'Çekirdek', kisa: 'Çekirdek', tur: 'ic', zarli: true, dna: true, gorev: 'Kalıtım ve yönetim', is: 'DNA’yı taşır ve hücreyi yönetir.' },
  er: { ad: 'Endoplazmik retikulum', kisa: 'ER', tur: 'ic', zarli: true, gorev: 'Üretim ve taşıma', is: 'Protein ve lipit üretiminde görev alır, maddeleri hücre içinde taşır.' },
  golgi: { ad: 'Golgi aygıtı', kisa: 'Golgi', tur: 'ic', zarli: true, gorev: 'Paketleme', is: 'Endoplazmik retikulumdan gelen maddeleri işler, paketler ve yollar.' },
  mito: { ad: 'Mitokondri', kisa: 'Mitokondri', tur: 'ic', zarli: true, gorev: 'Enerji', is: 'Oksijenli solunumla besinden enerji (ATP) elde eder.' },
  lizozom: { ad: 'Lizozom', kisa: 'Lizozom', tur: 'ic', zarli: true, gorev: 'Sindirim', is: 'Hücre içi sindirimi yapar.' },
  sentrozom: { ad: 'Sentrozom', kisa: 'Sentrozom', tur: 'ic', gorev: 'Bölünme', is: 'Hücre bölünmesinde iğ ipliklerini oluşturur.' },
  koful: { ad: 'Koful', kisa: 'Koful', tur: 'ic', zarli: true, gorev: 'Depo', is: 'Su, besin ve atık maddeleri depolar.' },
  kloroplast: { ad: 'Kloroplast', kisa: 'Kloroplast', tur: 'ic', zarli: true, gorev: 'Fotosentez', is: 'Işık enerjisiyle besin üretir.' },
};

/** Tablo ve gösterimlerde yapıların sırası: önce katmanlar (dıştan içe), sonra iç yapılar. */
export const STRUCT_KEYS = ['kapsul', 'duvar', 'zar', 'sito', 'nukleoit', 'cekirdek', 'ribozom', 'plazmit', 'er', 'golgi', 'mito', 'kloroplast', 'lizozom', 'sentrozom', 'koful', 'kamci', 'pilus'];

/** Dizinin sırası: basitten karmaşığa. */
export const CELL_KEYS = ['bakteri', 'hayvan', 'bitki'];

/**
 * Hücreler. katmanlar: dıştan içe sınır katmanları ve sitoplazma. yapilar: hücrenin bütün yapıları,
 * kurallara uygun bir yerleştirme sırasıyla (otomatik adım ve gösterimler bu sırayı izler).
 * raf: Uygula bölümünde sunulan yapılar (hücrenin yapıları ve üç çeldirici).
 */
export const CELLS = {
  bakteri: {
    ad: 'Bakteri hücresi',
    kisa: 'Bakteri',
    tip: 'prokaryot',
    katmanlar: ['kapsul', 'duvar', 'zar', 'sito'],
    yapilar: ['zar', 'duvar', 'kapsul', 'sito', 'nukleoit', 'ribozom', 'plazmit', 'kamci', 'pilus'],
    raf: ['zar', 'cekirdek', 'sito', 'duvar', 'ribozom', 'mito', 'kapsul', 'nukleoit', 'kamci', 'kloroplast', 'pilus', 'plazmit'],
  },
  hayvan: {
    ad: 'Hayvan hücresi',
    kisa: 'Hayvan',
    tip: 'okaryot',
    katmanlar: ['zar', 'sito'],
    yapilar: ['zar', 'sito', 'cekirdek', 'er', 'ribozom', 'golgi', 'lizozom', 'mito', 'sentrozom', 'koful'],
    raf: ['zar', 'duvar', 'sito', 'cekirdek', 'mito', 'kloroplast', 'ribozom', 'er', 'golgi', 'nukleoit', 'lizozom', 'sentrozom', 'koful'],
  },
  bitki: {
    ad: 'Bitki hücresi',
    kisa: 'Bitki',
    tip: 'okaryot',
    katmanlar: ['duvar', 'zar', 'sito'],
    yapilar: ['zar', 'duvar', 'sito', 'cekirdek', 'er', 'ribozom', 'golgi', 'mito', 'kloroplast', 'koful'],
    raf: ['duvar', 'zar', 'kapsul', 'sito', 'cekirdek', 'kloroplast', 'mito', 'sentrozom', 'ribozom', 'er', 'golgi', 'nukleoit', 'koful'],
  },
};

export const TIP_AD = { prokaryot: 'Prokaryot', okaryot: 'Ökaryot' };

/** Dizinin toplam hamle sayısı ve hücrelerin başlangıç sıraları: [0, 9, 19, 29]. */
export const STARTS = CELL_KEYS.reduce((a, k) => [...a, a[a.length - 1] + CELLS[k].yapilar.length], [0]);
export const TOTAL = STARTS[STARTS.length - 1];

/** Yerleşmiş katmanlar, dıştan içe. */
export const layersOf = (cellId, placed) => CELLS[cellId].katmanlar.filter((k) => placed.includes(k));

/** DNA'nın durduğu yere göre hücre türü; DNA henüz yerleşmediyse null. */
export function tipOf(placed) {
  if (placed.includes('cekirdek')) return 'okaryot';
  if (placed.includes('nukleoit')) return 'prokaryot';
  return null;
}

export const membranousCount = (placed) => placed.filter((k) => STRUCT[k].zarli).length;

/**
 * Bağımsız doğrulama (kural motorunu kullanmaz): placed, yerleşme sırasıyla anahtarlardır.
 * Durum geçerliyse her katman içindeki ya da dışındaki komşusuna yaslanır, iç yapılar sitoplazmadadır.
 */
export function validState(cellId, placed) {
  const cell = CELLS[cellId];
  const set = new Set(placed);
  if (set.size !== placed.length) return false; // aynı yapı iki kez yerleşmez
  if (placed.some((k) => !cell.yapilar.includes(k))) return false; // hücreye ait olmayan yapı kalmaz
  const L = cell.katmanlar;
  const zi = L.indexOf('zar');
  for (let i = 0; i < L.length; i++) {
    if (!set.has(L[i])) continue;
    if (i < zi && !set.has(L[i + 1])) return false; // zarın dışındaki katman bir içindekine yaslanır
    if (i > zi && !set.has(L[i - 1])) return false; // sitoplazma zarın içindedir
  }
  for (const k of placed) {
    const t = STRUCT[k].tur;
    if (t === 'ic' && !set.has('sito')) return false;
    if (t === 'uzanti' && !set.has('duvar')) return false;
  }
  return true;
}

/** Hücre tamamlandığında beklenen yapı kümesi (sıradan bağımsız, alfabetik). */
export const fullSet = (cellId) => [...CELLS[cellId].yapilar].sort();
